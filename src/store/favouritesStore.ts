import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { setArtistStarred, setSongStarred } from '../api/favourites';
import { fetchStarred } from '../api/library';

// Which songs the user marked with ♥, and which artists they follow. The Pi
// has the real list, so the hearts are the same on every device; a copy is
// saved on the phone.
type FavouritesState = {
  songIds: Record<string, true>; // an object, so checking one id is quick
  toggleFavourite: (songId: string) => void;
  artistIds: Record<string, true>; // the artists the user follows
  toggleFollow: (artistId: string) => void;
  load: () => Promise<void>; // gets both lists from the Pi
  // Goes up when the server has saved a ♥, so an open Liked Songs page
  // re-loads.
  revision: number;
};

const toRecord = (ids: string[]) =>
  Object.fromEntries(ids.map(id => [id, true as const]));

export const useFavouritesStore = create<FavouritesState>()(
  persist(
    (set, get) => ({
      songIds: {},
      // The heart changes straight away; if the server says no, it flips back.
      toggleFavourite: songId => {
        const starred = !get().songIds[songId];
        const apply = (on: boolean) =>
          set(state => {
            const songIds = { ...state.songIds };
            if (on) songIds[songId] = true;
            else delete songIds[songId];
            return { songIds };
          });
        apply(starred);
        setSongStarred(songId, starred)
          .then(() => set(state => ({ revision: state.revision + 1 })))
          .catch(() => apply(!starred));
      },

      artistIds: {},
      // Same as the hearts: changes straight away, flips back on failure.
      toggleFollow: artistId => {
        const following = !get().artistIds[artistId];
        const apply = (on: boolean) =>
          set(state => {
            const artistIds = { ...state.artistIds };
            if (on) artistIds[artistId] = true;
            else delete artistIds[artistId];
            return { artistIds };
          });
        apply(following);
        setArtistStarred(artistId, following).catch(() => apply(!following));
      },

      revision: 0,
      load: async () => {
        const { songs, artistIds } = await fetchStarred();
        set({
          songIds: toRecord(songs.map(song => song.id)),
          artistIds: toRecord(artistIds),
        });
      },
    }),
    {
      name: 'favourites',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ songIds, artistIds }) => ({ songIds, artistIds }),
    },
  ),
);
