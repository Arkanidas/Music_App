import { File, Paths } from 'expo-file-system';
import SoundMeter from '../../modules/sound-meter';
import { downloadUrl } from '../api/subsonic';
import { beatFile, songUri, waveFile } from '../downloads/files';
import { Beat, findBeat, FRAME } from '../utils/beat';
import { PIECE_SECONDS, Wave } from '../utils/wave';

// Listens to songs: how loud and how high each part sounds, for the bars of
// the progress bar, and when the kicks come, for backgrounds that move to the
// beat. That happens once per song: the answers are kept on the phone, so
// they're there at once next time and never change.

// Enough to measure with, and quick to get. Never heard by anyone.
const BITRATE = 128;

export const getWave = keep<Wave>(waveFile, songId =>
  listen(songId, PIECE_SECONDS, ({ power, tone }) => ({
    loudness: power.map(p => Math.round(10 * Math.log10(p + 1e-10))),
    tone: tone.map(Math.round),
  })),
);

// null: this song has no clear beat.
export const getBeat = keep<Beat | null>(beatFile, songId =>
  listen(songId, FRAME, ({ bass }) => {
    if (!bass) throw new Error('This app was built without bass');
    return findBeat(bass);
  }),
);

let queue: Promise<unknown> = Promise.resolve();

// Makes a function that gives the answer for a song: from its file, or else
// by measuring. Asking for the same song twice doesn't measure it twice.
function keep<T>(
  fileFor: (songId: string) => File,
  measure: (songId: string) => Promise<T>,
) {
  const busy = new Map<string, Promise<T>>();

  async function load(songId: string): Promise<T> {
    const file = fileFor(songId);
    try {
      if (file.exists) return JSON.parse(await file.text());
    } catch {} // half a file: measure again
    // One at a time, to keep the phone quick.
    const measuring = queue.then(() => measure(songId));
    queue = measuring.catch(() => {});
    const answer = await measuring;
    try {
      await file.write(JSON.stringify(answer));
    } catch {}
    return answer;
  }

  return (songId: string): Promise<T> => {
    const running = busy.get(songId);
    if (running) return running;
    const answer = load(songId).finally(() => busy.delete(songId));
    busy.set(songId, answer);
    return answer;
  };
}

type Measured = Awaited<ReturnType<NonNullable<typeof SoundMeter>['measure']>>;

async function listen<T>(
  songId: string,
  seconds: number,
  answer: (measured: Measured) => T,
): Promise<T> {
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
    return answer(await SoundMeter.measure(local ?? copy.uri, seconds));
  } finally {
    if (!local && copy.exists) copy.delete();
  }
}
