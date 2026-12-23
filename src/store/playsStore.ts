import { create } from 'zustand';

// The last play that was counted on your account. The audio engine sets it;
// a page that shows play counts can watch it and count along, without asking
// the Pi for everything again.
type PlaysState = {
  // A new object for every play, so playing the same song twice is noticed.
  last: { songId: string } | null;
  played: (songId: string) => void;
};

export const usePlaysStore = create<PlaysState>()(set => ({
  last: null,
  played: songId => set({ last: { songId } }),
}));
