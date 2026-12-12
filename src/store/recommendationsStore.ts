import { create } from 'zustand';

// Songs the user said "Don't recommend this" about. Home sections leave
// them out. Later this can be saved on the phone so it lasts between launches.
type RecommendationsState = {
  hiddenSongIds: string[];
  dontRecommend: (songId: string) => void;
};

export const useRecommendationsStore = create<RecommendationsState>()(set => ({
  hiddenSongIds: [],
  dontRecommend: songId =>
    set(state => ({ hiddenSongIds: [...state.hiddenSongIds, songId] })),
}));
