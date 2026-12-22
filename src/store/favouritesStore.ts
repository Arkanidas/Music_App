import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { setArtistStarred, setSongStarred } from '../api/favourites';

// Which songs the user marked with ♥, and which artists they follow. Saved on the phone, and sent to the
// server so the hearts are the same on every device (see api/favourites.ts).
type FavouritesState = {
  songIds: Record<string, true>; // an object, so checking one id is quick
  toggleFavourite: (songId: string) => void;
  artistIds: Record<string, true>; // the artists the user follows
  toggleFollow: (artistId: string) => void;
};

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
        setSongStarred(songId, starred).catch(() => apply(!starred));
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
    }),
    {
      name: 'favourites',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
