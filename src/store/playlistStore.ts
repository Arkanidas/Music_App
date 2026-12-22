import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { setSongInPlaylist } from '../api/playlists';
import { getMockPlaylists, getMockPlaylistSongs } from '../data/mockLibrary';
import { Playlist } from '../types/music';

// The user's changes to playlists: which songs they hold now, and when they
// were changed. A playlist that isn't in here is still as the server (for
// now: the placeholder data) has it. Saved on the phone.
type PlaylistEdit = {
  songIds: string[]; // every song in the playlist, in order
  changed: string; // ISO date and time, used by the "Recent" sorting
};

type PlaylistState = {
  edits: Record<string, PlaylistEdit>; // by playlist id
  // Puts a song last in a playlist, or takes it out.
  setSong: (playlistId: string, songId: string, included: boolean) => void;
};

// The ids of the songs in a playlist right now, with the user's changes.
export function playlistSongIds(
  edits: Record<string, PlaylistEdit>,
  playlistId: string,
): string[] {
  return (
    edits[playlistId]?.songIds ??
    getMockPlaylistSongs(playlistId).map(song => song.id)
  );
}

export const usePlaylistStore = create<PlaylistState>()(
  persist(
    set => ({
      edits: {},
      // Changes straight away; if the server says no, it's changed back.
      setSong: (playlistId, songId, included) => {
        const apply = (on: boolean) =>
          set(state => {
            const others = playlistSongIds(state.edits, playlistId).filter(
              id => id !== songId,
            );
            return {
              edits: {
                ...state.edits,
                [playlistId]: {
                  songIds: on ? [...others, songId] : others,
                  changed: new Date().toISOString(),
                },
              },
            };
          });
        apply(included);
        setSongInPlaylist(playlistId, songId, included).catch(() =>
          apply(!included),
        );
      },
    }),
    {
      name: 'playlists',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

// All the user's playlists, with up-to-date song counts and dates. Screens
// using this redraw by themselves when a song is added or removed.
export function usePlaylists(): Playlist[] {
  const edits = usePlaylistStore(state => state.edits);
  return useMemo(
    () =>
      getMockPlaylists().map(playlist => {
        const edit = edits[playlist.id];
        return edit
          ? {
              ...playlist,
              songCount: edit.songIds.length,
              changed: edit.changed,
            }
          : playlist;
      }),
    [edits],
  );
}
