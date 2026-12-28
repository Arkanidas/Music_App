import { PlaylistWithSongs } from '../src/api/library';
import {
  downloadPlaylist,
  downloadSong,
  removeAllDownloads,
  removeDownload,
  removeSong,
  updateDownload,
} from '../src/downloads/downloader';
import { songDownload, useDownloadsStore } from '../src/store/downloadsStore';
import { Song } from '../src/types/music';

// Which songs are kept on the phone (see downloader.ts). The files themselves
// are pretended: `mockFiles` has the ones that would be there.

const mockFiles = new Set<string>();
jest.mock('expo-file-system', () => ({
  File: {
    downloadFileAsync: async (_: string, file: { name: string }) =>
      mockFiles.add(file.name),
  },
}));
jest.mock('../src/downloads/files', () => ({
  songFile: (name: string) => ({ name, size: 1_000_000 }),
  coverFile: (id: string) => ({ name: `cover-${id}` }),
  deleteFile: ({ name }: { name: string }) => mockFiles.delete(name),
  makeFolders: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async () => null,
  setItem: async () => {},
}));
jest.mock('../src/api/library', () => ({ LIKED_ID: 'liked' }));
jest.mock('../src/api/server', () => ({ checkServer: jest.fn() }));
jest.mock('../src/api/subsonic', () => ({
  coverUrl: () => 'cover',
  downloadUrl: () => 'song',
}));
jest.mock('../src/store/favouritesStore', () => ({}));
jest.mock('../src/store/playlistStore', () => ({}));
jest.mock('../src/store/serverStore', () => ({
  useServerStore: { getState: () => ({ server: {}, pingMs: 5 }) },
}));
jest.mock('../src/store/settingsStore', () => ({
  DOWNLOAD_BITRATE: { high: 320 },
  useSettingsStore: { getState: () => ({ downloadQuality: 'high' }) },
}));

const song = (id: string) => ({ id, title: id, duration: 100 } as Song);
const list = (id: string, songs: string) =>
  ({ id, songs: [...songs].map(song) } as PlaylistWithSongs);
const store = () => useDownloadsStore.getState();
const settle = () => new Promise<void>(resolve => setTimeout(resolve, 20));
const files = () => [...mockFiles].sort().join('');
const status = (id: string) => songDownload(store(), id);

beforeEach(async () => {
  removeAllDownloads();
  await settle();
  mockFiles.clear();
});

test('one song of a playlist: download it, and remove it again', async () => {
  const page = list('p', 'ABC');
  expect(status('B')).toBe('none');
  downloadSong(song('B'), page);
  expect(status('B')).toBe('busy');
  await settle();
  expect(status('B')).toBe('done');
  expect(files()).toBe('B');
  // The page opens without the Pi, but the playlist itself isn't downloaded.
  expect(store().pages.p.songs).toHaveLength(3);
  expect(store().playlists).toEqual({});
  removeSong('B');
  expect(status('B')).toBe('none');
  expect(files()).toBe('');
  expect(store().pages).toEqual({});
});

test('stopping a song that is still on its way', async () => {
  downloadSong(song('A'), list('p', 'AB'));
  removeSong('A');
  await settle();
  expect(status('A')).toBe('none');
  expect(files()).toBe('');
});

test('a song removed from a downloaded playlist stays away', async () => {
  const page = list('p', 'ABC');
  downloadPlaylist(page);
  await settle();
  expect(files()).toBe('ABC');
  removeSong('B');
  updateDownload(list('p', 'ABCD')); // the playlist was changed on the Pi
  await settle();
  expect(files()).toBe('ACD');
  expect(status('B')).toBe('none');
  downloadSong(song('B'), page);
  await settle();
  expect(files()).toBe('ABCD');
  expect(store().singles).toEqual({}); // it belongs to the playlist again
  removeDownload('p');
  expect(files()).toBe('');
});

test('removing the last song: the playlist is not downloaded any more', async () => {
  downloadPlaylist(list('p', 'AB'));
  await settle();
  removeSong('A');
  removeSong('B');
  expect(store()).toMatchObject({ playlists: {}, skipped: {}, songs: {} });
});

test('a single song stays when its playlist is removed', async () => {
  downloadSong(song('A'), list('p', 'AB'));
  downloadPlaylist(list('p', 'AB'));
  await settle();
  expect(store().pages).toEqual({});
  removeDownload('p');
  expect(files()).toBe('A');
  expect(store().pages.p).toBeDefined();
});
