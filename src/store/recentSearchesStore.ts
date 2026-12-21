import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SearchItem } from '../api/search';

const MAX_RECENT = 10;

type RecentSearchesState = {
  items: SearchItem[]; // newest first
  add: (item: SearchItem) => void;
  remove: (item: SearchItem) => void;
  clear: () => void;
};

const sameItem = (a: SearchItem, b: SearchItem) =>
  a.kind === b.kind && a.id === b.id;

// What the user opened from the search page, shown under "Recent searches"
// when the search field is empty. Kept on the phone (it's private to this
// device, like in Spotify), so it survives restarts.
export const useRecentSearchesStore = create<RecentSearchesState>()(
  persist(
    set => ({
      items: [],
      // Moves the item to the top (removing it lower down if it was
      // already there) and keeps at most 10.
      add: item =>
        set(state => ({
          items: [item, ...state.items.filter(i => !sameItem(i, item))].slice(
            0,
            MAX_RECENT,
          ),
        })),
      remove: item =>
        set(state => ({ items: state.items.filter(i => !sameItem(i, item)) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'recent-searches', // the key in AsyncStorage
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({ items: state.items }),
    },
  ),
);
