package com.musikapp.soundmeter

import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.nio.ByteOrder
import kotlin.coroutines.coroutineContext
import kotlin.math.PI
import kotlin.math.asin
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.sqrt

// Listens to a whole song file, much faster than playing it, and measures
// every piece of `seconds` long. The iPhone version is ios/SoundMeterModule.swift
// and must measure in the same way.
class SoundMeterModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SoundMeter")

    // See src/utils/wait.ts.
    AsyncFunction("wait") Coroutine { ms: Double ->
      delay(ms.toLong())
    }

    AsyncFunction("measure") Coroutine { uri: String, seconds: Double ->
      withContext(Dispatchers.Default) {
        // Several frames at once is much quicker. In case a phone's decoder
        // can't do that and drops some: once more, one by one.
        val quick = measure(uri, seconds, BATCH_BYTES)
        val result = if (quick.isWhole) quick else measure(uri, seconds, 0)
        mapOf("power" to result.power, "tone" to result.tone, "bass" to result.bass)
      }
    }
  }

  private class Result(
    val power: List<Double>,
    val tone: List<Double>,
    val bass: List<Double>,
    val isWhole: Boolean
  )

  // `batchBytes`: how much compressed sound to send at once (0: one frame).
  private suspend fun measure(uri: String, seconds: Double, batchBytes: Int): Result {
    val extractor = MediaExtractor()
    var codec: MediaCodec? = null
    try {
      extractor.setDataSource(requireNotNull(Uri.parse(uri).path) { "Not a file" })
      val track = (0 until extractor.trackCount).firstOrNull {
        extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
      } ?: throw IllegalArgumentException("No sound in this file")
      extractor.selectTrack(track)
      val input = extractor.getTrackFormat(track)
      val decoder = MediaCodec.createDecoderByType(input.getString(MediaFormat.KEY_MIME)!!)
      codec = decoder
      if (batchBytes > 0) input.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, batchBytes)
      // Ask for as much speed as possible, not just enough to play along.
      input.setInteger(MediaFormat.KEY_PRIORITY, 1)
      input.setFloat(MediaFormat.KEY_OPERATING_RATE, Short.MAX_VALUE.toFloat())
      decoder.configure(input, null, null, 0)
      decoder.start()

      var meter: Meter? = null
      var isFloat = false
      val info = MediaCodec.BufferInfo()
      var allSent = false
      var lastTime = 0L // where the last frame belongs, in microseconds
      while (true) {
        coroutineContext.ensureActive()
        // Compressed sound in: fill every free slot, so the decoder never has
        // to wait for us.
        while (!allSent) {
          val slot = decoder.dequeueInputBuffer(0)
          if (slot < 0) break
          val buffer = decoder.getInputBuffer(slot)!!
          val time = extractor.sampleTime
          var size = 0
          do {
            buffer.clear()
            val frame = extractor.readSampleData(buffer, size)
            if (frame < 0) break
            size += frame
            lastTime = extractor.sampleTime
            extractor.advance()
          } while (batchBytes > 0 && buffer.capacity() - size >= BIGGEST_FRAME)
          if (size == 0) {
            decoder.queueInputBuffer(slot, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
            allSent = true
          } else {
            decoder.queueInputBuffer(slot, 0, size, time, 0)
          }
        }
        // The real sound wave out.
        val slot = decoder.dequeueOutputBuffer(info, WAIT_US)
        if (slot < 0) continue
        if (info.size > 0) {
          val current = meter ?: decoder.outputFormat.let { format ->
            isFloat = format.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
              format.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
            Meter(
              format.getInteger(MediaFormat.KEY_SAMPLE_RATE),
              format.getInteger(MediaFormat.KEY_CHANNEL_COUNT),
              seconds
            ).also { meter = it }
          }
          val bytes = decoder.getOutputBuffer(slot)!!.order(ByteOrder.nativeOrder())
          bytes.position(info.offset).limit(info.offset + info.size)
          val samples = if (isFloat) {
            FloatArray(info.size / 4).also { bytes.asFloatBuffer().get(it) }
          } else {
            val whole = ShortArray(info.size / 2).also { bytes.asShortBuffer().get(it) }
            FloatArray(whole.size) { whole[it] / 32768f }
          }
          current.add(samples)
        }
        decoder.releaseOutputBuffer(slot, false)
        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
      }
      val done = meter ?: throw IllegalArgumentException("No sound in this file")
      done.finish()
      val measured = done.power.size * seconds
      return Result(done.power, done.tone, done.bass, measured >= lastTime / 1e6 - 1)
    } finally {
      codec?.release()
      extractor.release()
    }
  }

  private companion object {
    const val WAIT_US = 5_000L
    const val BATCH_BYTES = 32_768
    const val BIGGEST_FRAME = 4_096 // of an mp3, with room to spare
  }
}

// Adds up samples and writes down three numbers for each piece:
//  power: how strong the sound is (0–1, the average of each sample squared)
//  tone:  how high it sounds, in Hz. A high tone goes up and down quickly, so
//         neighbouring samples differ a lot; a low one changes slowly. The
//         differences compared to the strength give the average pitch.
//  bass:  how strong only the low tones are, like the kick of a drum. Each
//         sample moves a value just a small step towards itself, so quick
//         (high) ups and downs cancel out. Twice, to lose more of them.
private class Meter(private val rate: Int, private val channels: Int, seconds: Double) {
  val power = ArrayList<Double>()
  val tone = ArrayList<Double>()
  val bass = ArrayList<Double>()

  private val pieceSize = (rate * seconds).toInt() * channels
  private val previous = FloatArray(channels)
  private val step = (1 - exp(-2 * PI * BASS_HZ / rate)).toFloat()
  private val low = FloatArray(channels)
  private val lower = FloatArray(channels)
  private var count = 0
  private var strength = 0.0
  private var change = 0.0
  private var lowStrength = 0.0

  fun add(samples: FloatArray) {
    var i = 0
    while (i < samples.size) {
      // As far as this piece goes, or these samples.
      val end = min(samples.size, i + pieceSize - count)
      count += end - i
      var sum = 0.0
      var steps = 0.0
      var lows = 0.0
      while (i < end) {
        for (channel in 0 until channels) {
          val sample = samples[i++]
          val difference = sample - previous[channel]
          previous[channel] = sample
          sum += sample * sample
          steps += difference * difference
          low[channel] += step * (sample - low[channel])
          lower[channel] += step * (low[channel] - lower[channel])
          lows += lower[channel] * lower[channel]
        }
      }
      strength += sum
      change += steps
      lowStrength += lows
      if (count == pieceSize) finish()
    }
  }

  fun finish() {
    if (count == 0) return
    power.add(strength / count)
    val ratio = if (strength > 0) min(1.0, sqrt(change / strength) / 2) else 0.0
    tone.add(asin(ratio) * rate / PI)
    bass.add(lowStrength / count)
    count = 0
    strength = 0.0
    change = 0.0
    lowStrength = 0.0
  }

  private companion object {
    const val BASS_HZ = 150
  }
}
