import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PlaylistWithSongs } from '../api/library';
import { Song } from '../types/music';

// What's saved on this phone, to play without the Pi. This store is only the
// administration; downloads/downloader.ts gets and deletes the real files.
type DownloadsState = {
  // The playlists you tapped "download" on, as they were last seen. The page
  // of such a playlist can be shown without the Pi.
  playlists: Record<string, PlaylistWithSongs>;
  // The songs you downloaded one by one, from a song's menu.
  singles: Record<string, Song>;
  // Songs of a downloaded playlist that you removed from this phone, so they
  // aren't downloaded again: song id → true.
  skipped: Record<string, true>;
  // Playlists that aren't downloaded, but have a single in them. Kept so
  // their page opens without the Pi and you can get to that song.
  pages: Record<string, PlaylistWithSongs>;
  // Which songs are really here: song id → true.
  songs: Record<string, true>;
  // And which covers: the cover's id on the server → true.
  covers: Record<string, true>;
};

export const useDownloadsStore = create<DownloadsState>()(
  persist(
    (): DownloadsState => ({
      playlists: {},
      singles: {},
      skipped: {},
      pages: {},
      songs: {},
      covers: {},
    }),
    { name: 'downloads', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

// Every song that should be on this phone, the singles first.
export const wantedSongs = (state: DownloadsState): Song[] => [
  ...Object.values(state.singles),
  ...Object.values(state.playlists)
    .flatMap(playlist => playlist.songs)
    .filter(song => !state.skipped[song.id]),
];

// One song: is it on the phone, on its way (or waiting for its turn), or not
// downloaded?
export type SongDownload = 'done' | 'busy' | 'none';
export const songDownload = (
  state: DownloadsState,
  songId: string,
): SongDownload => {
  if (state.songs[songId]) return 'done';
  return wantedSongs(state).some(({ id }) => id === songId) ? 'busy' : 'none';
};

// How far each song is that's being downloaded now, from 0 to 1. A store of
// its own, because it changes all the time and doesn't have to be saved.
export const useDownloadProgress = create<{ songs: Record<string, number> }>(
  () => ({ songs: {} }),
);

// How far a playlist is, from 0 to 1. null: it isn't being downloaded and
// hasn't been. 1: every song is on the phone, apart from the ones you removed.
export function usePlaylistDownload(playlistId: string): number | null {
  const playlist = useDownloadsStore(state => state.playlists[playlistId]);
  const done = useDownloadsStore(state => state.songs);
  const skipped = useDownloadsStore(state => state.skipped);
  const busy = useDownloadProgress(state => state.songs);
  if (!playlist) return null;
  const ids = [...new Set(playlist.songs.map(song => song.id))].filter(
    id => !skipped[id],
  );
  if (ids.length === 0) return 1;
  const total = ids.reduce(
    (sum, id) => sum + (done[id] ? 1 : busy[id] ?? 0),
    0,
  );
  return total / ids.length;
}
