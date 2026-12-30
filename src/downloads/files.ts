import { Directory, File, Paths } from 'expo-file-system';
import { useDownloadsStore } from '../store/downloadsStore';

// Where the downloaded files are: a folder that belongs to this app, which
// the phone never empties by itself. (Removing the app does delete it.)

const folder = (name: string) => new Directory(Paths.document, name);
// Ids are used as file names, so anything unusual in them is replaced.
const safe = (id: string) => id.replace(/[^\w-]/g, '_');

export const songFile = (id: string) =>
  new File(folder('songs'), `${safe(id)}.mp3`);
export const coverFile = (id: string) =>
  new File(folder('covers'), `${safe(id)}.jpg`);

// Lyrics that were shown before (see api/lyrics.ts).
export const lyricsFile = (id: string) =>
  new File(folder('lyrics'), `${safe(id)}.json`);

// The measured sound of songs (see player/waves.ts).
export const waveFile = (id: string) =>
  new File(folder('waves'), `${safe(id)}.json`);

// And when its kicks come.
export const beatFile = (id: string) =>
  new File(folder('waves'), `${safe(id)}.beat.json`);

// For logging out: everything that was looked up about songs.
export function deleteSongInfo() {
  for (const name of ['lyrics', 'waves']) {
    if (folder(name).exists) folder(name).delete();
  }
  makeFolders();
}

export function makeFolders() {
  for (const name of ['songs', 'covers', 'lyrics', 'waves']) {
    folder(name).create({ idempotent: true, intermediates: true });
  }
}

export function deleteFile(file: File) {
  if (file.exists) file.delete();
}

// The address of a downloaded song or cover on the phone; null if it isn't
// downloaded. Made again each time: iOS moves the folder with every update.
export const songUri = (id: string): string | null =>
  useDownloadsStore.getState().songs[id] ? songFile(id).uri : null;
export const coverUri = (id: string): string | null =>
  useDownloadsStore.getState().covers[id] ? coverFile(id).uri : null;
