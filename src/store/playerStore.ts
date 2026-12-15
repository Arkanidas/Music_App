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
  // Where the music is playing from (a playlist id), or null. The playlist
  // page uses it to show a pause button only on the playlist that's playing.
  sourceId: string | null;
  // Shuffle stays on or off until it's tapped again, on every page.
  shuffle: boolean;

  togglePlay: () => void;
  toggleShuffle: () => void;
  // Start playing a list of songs (a playlist), from `startIndex` if given.
  playList: (songs: Song[], sourceId: string, startIndex?: number) => void;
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
  sourceId: null,
  shuffle: false,

  // `set` merges the returned object into the state. Passing a function
  // gives you the current state, so the new value can depend on the old one.
  togglePlay: () => set(state => ({ isPlaying: !state.isPlaying })),

  toggleShuffle: () => set(state => ({ shuffle: !state.shuffle })),

  playList: (songs, sourceId, startIndex) =>
    set(state => {
      if (songs.length === 0) {
        return {};
      }
      // No song picked (the big play button): start at the top, or at a
      // random song when shuffle is on.
      const start =
        startIndex ??
        (state.shuffle ? Math.floor(Math.random() * songs.length) : 0);
      // Shuffle on: every other song, in random order.
      // Shuffle off: the songs after the chosen one, in playlist order.
      const rest = state.shuffle
        ? shuffled(songs.filter((_, i) => i !== start))
        : songs.slice(start + 1);
      return {
        current: songs[start],
        queue: rest,
        isPlaying: true,
        sourceId,
      };
    }),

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

// A shuffled copy of a list (the Fisher–Yates shuffle): walk backwards and
// swap each item with a random one before it. Every order is equally likely.
function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
