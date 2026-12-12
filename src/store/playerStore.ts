import { create } from 'zustand';
import { getMockQueue } from '../data/mockLibrary';
import { Song } from '../types/music';

// The player's state, shared by every screen that needs it (the Queue page
// now, the "Now playing" pill later). Zustand is a small state library:
// `create` makes a hook, and any component calling it re-renders when the
// part of the state it reads changes.
//
// For now nothing actually plays. Later these actions will also tell
// react-native-track-player what to do.
type PlayerState = {
  current: Song | null; // the song on the turntable
  queue: Song[]; // songs up next, in order
  isPlaying: boolean;

  togglePlay: () => void;
  playNext: (song: Song) => void; // put a song first in the queue
  addToQueue: (song: Song) => void; // put a song last in the queue
  removeFromQueue: (songId: string) => void;
  clearQueue: () => void;
  moveInQueue: (from: number, to: number) => void; // for drag-to-reorder later
};

// Placeholder: start with the first mock song playing and the rest queued.
const [firstSong, ...upNext] = getMockQueue();

export const usePlayerStore = create<PlayerState>()(set => ({
  current: firstSong ?? null,
  queue: upNext,
  isPlaying: true,

  // `set` merges the returned object into the state. Passing a function
  // gives you the current state, so the new value can depend on the old one.
  togglePlay: () => set(state => ({ isPlaying: !state.isPlaying })),

  // Both take the song out first if it's already queued, so it never shows
  // up twice (the queue list uses the song id as each row's key).
  playNext: song =>
    set(state => ({
      queue: [song, ...state.queue.filter(s => s.id !== song.id)],
    })),

  addToQueue: song =>
    set(state => ({
      queue: [...state.queue.filter(s => s.id !== song.id), song],
    })),

  removeFromQueue: songId =>
    set(state => ({ queue: state.queue.filter(song => song.id !== songId) })),

  clearQueue: () => set({ queue: [] }),

  moveInQueue: (from, to) =>
    set(state => {
      const queue = [...state.queue]; // copy, never change state in place
      const [moved] = queue.splice(from, 1); // take the song out…
      queue.splice(to, 0, moved); // …and put it back at its new position
      return { queue };
    }),
}));
