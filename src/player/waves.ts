import { File, Paths } from 'expo-file-system';
import SoundMeter from '../../modules/sound-meter';
import { downloadUrl } from '../api/subsonic';
import { songUri, waveFile } from '../downloads/files';
import { PIECE_SECONDS, Wave } from '../utils/wave';

// Measures how loud and how high each part of a song sounds, for the bars of
// the progress bar. That happens once per song: the answer is kept on the
// phone, so the bars are there at once next time and never change.

// Enough to measure with, and quick to get. Never heard by anyone.
const BITRATE = 128;

const busy = new Map<string, Promise<Wave>>();
let queue: Promise<unknown> = Promise.resolve();

// Asking for the same song twice doesn't measure it twice.
export function getWave(songId: string): Promise<Wave> {
  const running = busy.get(songId);
  if (running) return running;
  const wave = load(songId).finally(() => busy.delete(songId));
  busy.set(songId, wave);
  return wave;
}

async function load(songId: string): Promise<Wave> {
  const file = waveFile(songId);
  try {
    if (file.exists) return JSON.parse(await file.text());
  } catch {} // half a file: measure again
  // One at a time, to keep the phone quick.
  const measuring = queue.then(() => measure(songId));
  queue = measuring.catch(() => {});
  const wave = await measuring;
  try {
    await file.write(JSON.stringify(wave));
  } catch {}
  return wave;
}

async function measure(songId: string): Promise<Wave> {
  if (!SoundMeter) throw new Error('This app was built without SoundMeter');
  // A downloaded song is already here. Otherwise get a small copy of it, and
  // throw that away afterwards.
  const local = songUri(songId);
  const copy = new File(Paths.cache, 'measuring.mp3');
  try {
    if (!local) {
      await File.downloadFileAsync(downloadUrl(songId, BITRATE), copy, {
        idempotent: true,
      });
    }
    const { power, tone } = await SoundMeter.measure(
      local ?? copy.uri,
      PIECE_SECONDS,
    );
    return {
      loudness: power.map(p => Math.round(10 * Math.log10(p + 1e-10))),
      tone: tone.map(Math.round),
    };
  } finally {
    if (!local && copy.exists) copy.delete();
  }
}
