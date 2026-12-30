import AVFoundation
import ExpoModulesCore

// Listens to a whole song file, much faster than playing it, and measures
// every piece of `seconds` long. The Android version, SoundMeterModule.kt, has
// more explanation; both must measure in the same way.
public class SoundMeterModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SoundMeter")

    // See src/utils/wait.ts.
    AsyncFunction("wait") { (ms: Double) async in
      try? await Task.sleep(nanoseconds: UInt64(ms * 1_000_000))
    }

    AsyncFunction("measure") { (url: URL, seconds: Double) -> [String: [Double]] in
      try measure(url, seconds)
    }
    .runOnQueue(DispatchQueue(label: "com.musikapp.soundmeter", qos: .utility))
  }
}

private func measure(_ url: URL, _ seconds: Double) throws -> [String: [Double]] {
  let file = try AVAudioFile(forReading: url)
  let format = file.processingFormat // always floats, one list per channel
  let channels = Int(format.channelCount)
  let pieceSize = AVAudioFrameCount(format.sampleRate * seconds)
  guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: pieceSize) else {
    return ["power": [], "tone": [], "bass": []]
  }
  var power = [Double]()
  var tone = [Double]()
  var bass = [Double]()
  var previous = [Float](repeating: 0, count: channels)
  // For the bass: the low tones, below about 150 Hz.
  let bassStep = Float(1 - exp(-2 * Double.pi * 150 / format.sampleRate))
  var low = [Float](repeating: 0, count: channels)
  var lower = [Float](repeating: 0, count: channels)
  var strength = 0.0
  var change = 0.0
  var lowStrength = 0.0
  var count = 0

  func finish() {
    if count == 0 { return }
    power.append(strength / Double(count * channels))
    let ratio = strength > 0 ? min(1, (change / strength).squareRoot() / 2) : 0
    tone.append(asin(ratio) * format.sampleRate / Double.pi)
    bass.append(lowStrength / Double(count * channels))
    strength = 0
    change = 0
    lowStrength = 0
    count = 0
  }

  while file.framePosition < file.length {
    // A read may give less than asked for, so ask for the rest of the piece.
    try file.read(into: buffer, frameCount: pieceSize - AVAudioFrameCount(count))
    let frames = Int(buffer.frameLength)
    guard frames > 0, let samples = buffer.floatChannelData else { break }
    for channel in 0..<channels {
      for i in 0..<frames {
        let sample = samples[channel][i]
        let step = sample - previous[channel]
        previous[channel] = sample
        strength += Double(sample * sample)
        change += Double(step * step)
        low[channel] += bassStep * (sample - low[channel])
        lower[channel] += bassStep * (low[channel] - lower[channel])
        lowStrength += Double(lower[channel] * lower[channel])
      }
    }
    count += frames
    if count >= Int(pieceSize) { finish() }
  }
  finish()
  return ["power": power, "tone": tone, "bass": bass]
}
