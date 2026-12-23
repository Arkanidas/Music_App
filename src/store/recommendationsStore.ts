import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Songs the user said "Don't recommend this" about. Home sections leave
// them out. Saved on the phone, so it lasts between launches.
type RecommendationsState = {
  hiddenSongIds: string[];
  dontRecommend: (songId: string) => void;
};

export const useRecommendationsStore = create<RecommendationsState>()(
  persist(
    set => ({
      hiddenSongIds: [],
      dontRecommend: songId =>
        set(state => ({ hiddenSongIds: [...state.hiddenSongIds, songId] })),
    }),
    {
      name: 'recommendations',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
