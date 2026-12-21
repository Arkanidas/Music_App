import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { setSongStarred } from '../api/favourites';

// Which songs the user marked with ♥. Saved on the phone, and sent to the
// server so the hearts are the same on every device (see api/favourites.ts).
type FavouritesState = {
  songIds: Record<string, true>; // an object, so checking one id is quick
  toggleFavourite: (songId: string) => void;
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
    }),
    {
      name: 'favourites',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
