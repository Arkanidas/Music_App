import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  getPlaylists,
  LIKED_ID,
  likedPlaylist,
  username,
} from '../api/library';
import { toPlaylist } from '../api/mappers';
import {
  addSongsToPlaylist,
  changePlaylist,
  createPlaylist,
  deletePlaylist,
  fetchPlaylistSongIds,
  setSongInPlaylist,
} from '../api/playlists';
import { Playlist } from '../types/music';
import { mapLimit } from '../utils/async';
import { useFavouritesStore } from './favouritesStore';
import { useSettingsStore } from './settingsStore';
import { useToastStore } from './toastStore';

// The user's playlists, copied from the Pi. The copy is saved on the phone,
// so the page shows at once on start-up and refreshes a moment later.
type PlaylistState = {
  list: Playlist[]; // without Liked Songs
  // Which songs are in each of the user's own playlists, for the "Already
  // saved in" list. `changed` is the playlist's date when they were loaded:
  // if the server has a newer date, they're loaded again.
  songs: Record<string, { ids: string[]; changed: string }>;
  plays: Record<string, number>; // how often each was played on this phone
  // Goes up when the server has saved a change, so an open page re-loads.
  revision: Record<string, number>;

  load: () => Promise<void>;
  // Makes a playlist on the Pi and returns its id. Fails if the Pi says no.
  create: (name: string, songIds: string[]) => Promise<string>;
  // These wait for the Pi too, and fail if it says no.
  rename: (playlistId: string, name: string) => Promise<void>;
  remove: (playlistId: string) => Promise<void>;
  addSongs: (playlistId: string, songIds: string[]) => Promise<void>;
  // Lets the other users on the Pi see a playlist, or hides it from them.
  setPublic: (playlistId: string, isPublic: boolean) => void;
  // Puts a song last in a playlist, or takes it out.
  setSong: (playlistId: string, songId: string, included: boolean) => void;
  countPlay: (playlistId: string) => void;
};

// The list with one playlist changed.
const edited = (list: Playlist[], id: string, changes: Partial<Playlist>) =>
  list.map(p => (p.id === id ? { ...p, ...changes } : p));

const plusOne = (counts: Record<string, number>, id: string) => ({
  ...counts,
  [id]: (counts[id] ?? 0) + 1,
});

export const usePlaylistStore = create<PlaylistState>()(
  persist(
    (set, get) => ({
      list: [],
      songs: {},
      plays: {},
      revision: {},

      load: async () => {
        const list = (await getPlaylists()).map(p => toPlaylist(p, username()));
        set({ list });
        const outdated = list.filter(
          p => p.editable && get().songs[p.id]?.changed !== p.changed,
        );
        await mapLimit(outdated, 4, async ({ id, changed }) => {
          const ids = await fetchPlaylistSongIds(id);
          set(state => ({
            songs: { ...state.songs, [id]: { ids, changed } },
          }));
        });
      },

      // Waits for the Pi, because the Pi decides the new playlist's id.
      create: async (name, songIds) => {
        const made = toPlaylist(
          await createPlaylist(name, songIds),
          username(),
        );
        const { id, changed } = made;
        set(state => ({
          list: [made, ...state.list.filter(p => p.id !== id)],
          songs: { ...state.songs, [id]: { ids: songIds, changed } },
        }));
        return id;
      },

      rename: async (playlistId, name) => {
        await changePlaylist(playlistId, { name });
        const changed = new Date().toISOString();
        set(state => ({
          list: edited(state.list, playlistId, { name, changed }),
        }));
      },

      remove: async playlistId => {
        await deletePlaylist(playlistId);
        set(state => ({ list: state.list.filter(p => p.id !== playlistId) }));
      },

      addSongs: async (playlistId, songIds) => {
        if (playlistId === LIKED_ID) {
          songIds.forEach(id => get().setSong(LIKED_ID, id, true));
          return;
        }
        const ids = await addSongsToPlaylist(playlistId, songIds);
        const changed = new Date().toISOString();
        set(state => ({
          songs: { ...state.songs, [playlistId]: { ids, changed } },
          list: edited(state.list, playlistId, {
            songCount: ids.length,
            changed,
          }),
          revision: plusOne(state.revision, playlistId),
        }));
      },

      // Changes straight away, like setSong below.
      setPublic: (playlistId, isPublic) => {
        const apply = (on: boolean) =>
          set(state => ({
            list: edited(state.list, playlistId, { isPublic: on }),
          }));
        apply(isPublic);
        const name =
          get().list.find(p => p.id === playlistId)?.name ?? 'The playlist';
        const { showToast } = useToastStore.getState();
        changePlaylist(playlistId, { public: isPublic })
          .then(() => {
            showToast({
              name,
              message: isPublic ? 'is now public' : 'is now private',
            });
            // "Share my playlists" in Settings is only on if all are public.
            useSettingsStore
              .getState()
              .loadSharing()
              .catch(() => {});
          })
          .catch(() => {
            apply(!isPublic);
            showToast({ name, message: "couldn't be changed on the Pi" });
          });
      },

      // Changes straight away; if the server says no, it's changed back.
      setSong: (playlistId, songId, included) => {
        // Being in Liked Songs is the same as having a ♥.
        if (playlistId === LIKED_ID) {
          const { songIds, toggleFavourite } = useFavouritesStore.getState();
          if (!!songIds[songId] !== included) toggleFavourite(songId);
          return;
        }
        const apply = (on: boolean) =>
          set(state => {
            const others = (state.songs[playlistId]?.ids ?? []).filter(
              id => id !== songId,
            );
            const changed = new Date().toISOString();
            return {
              songs: {
                ...state.songs,
                [playlistId]: {
                  ids: on ? [...others, songId] : others,
                  changed,
                },
              },
              list: state.list.map(p =>
                p.id === playlistId
                  ? { ...p, changed, songCount: p.songCount + (on ? 1 : -1) }
                  : p,
              ),
            };
          });
        apply(included);
        setSongInPlaylist(playlistId, songId, included)
          .then(() =>
            set(state => ({ revision: plusOne(state.revision, playlistId) })),
          )
          .catch(() => {
            apply(!included);
            const playlist = get().list.find(p => p.id === playlistId);
            useToastStore.getState().showToast({
              name: playlist?.name ?? 'The playlist',
              message: "couldn't be changed on the Pi",
            });
          });
      },

      countPlay: playlistId =>
        set(state => ({ plays: plusOne(state.plays, playlistId) })),
    }),
    {
      name: 'playlists',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ list, songs, plays }) => ({ list, songs, plays }),
    },
  ),
);

// Whether a song is in a playlist right now.
export function isInPlaylist(playlistId: string, songId: string): boolean {
  return playlistId === LIKED_ID
    ? songId in useFavouritesStore.getState().songIds
    : usePlaylistStore.getState().songs[playlistId]?.ids.includes(songId) ??
        false;
}

// All playlists, Liked Songs included. Screens using this redraw by
// themselves when a song is added or removed.
export function usePlaylists(): Playlist[] {
  const list = usePlaylistStore(state => state.list);
  const plays = usePlaylistStore(state => state.plays);
  const liked = useFavouritesStore(state => state.songIds);
  return useMemo(
    () =>
      [likedPlaylist(Object.keys(liked).length, ''), ...list].map(playlist => ({
        ...playlist,
        playCount: plays[playlist.id] ?? 0,
      })),
    [list, plays, liked],
  );
}
