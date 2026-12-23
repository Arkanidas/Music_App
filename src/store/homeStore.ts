import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  fetchJustReleased,
  fetchQuickPicks,
  fetchRecentlyPlayed,
} from '../api/library';
import { Album, Song } from '../types/music';

// What the Home page shows. Kept on the phone, so Home isn't empty while the
// Pi is still answering.
type HomeState = {
  quickPicks: Song[];
  recentlyPlayed: Song[];
  justReleased: Album[];
  load: () => Promise<void>; // everything, on start-up and pull-to-refresh
  loadRecent: () => Promise<void>; // only Recently played, after each song
};

export const useHomeStore = create<HomeState>()(
  persist(
    (set, get) => ({
      quickPicks: [],
      recentlyPlayed: [],
      justReleased: [],
      load: async () => {
        // Each section appears as soon as its own answer is in.
        await Promise.all([
          fetchQuickPicks().then(quickPicks => set({ quickPicks })),
          fetchJustReleased().then(justReleased => set({ justReleased })),
          get().loadRecent(),
        ]);
      },
      loadRecent: async () => {
        set({ recentlyPlayed: await fetchRecentlyPlayed() });
      },
    }),
    {
      name: 'home',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ quickPicks, recentlyPlayed, justReleased }) => ({
        quickPicks,
        recentlyPlayed,
        justReleased,
      }),
    },
  ),
);
