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
// Repeat: off, the whole queue again from the start, or the same song.
export type RepeatMode = 'off' | 'all' | 'one';

type PlayerState = {
  current: Song | null; // the song on the turntable
  queue: Song[]; // songs up next, in order
  isPlaying: boolean;
  // Where the music is playing from (a playlist id), or null. The playlist
  // page uses it to show a pause button only on the playlist that's playing.
  sourceId: string | null;
  // Shuffle stays on or off until it's tapped again, on every page.
  shuffle: boolean;
  repeat: RepeatMode;
  position: number; // seconds into the current song
  history: Song[]; // songs played before the current one, oldest first

  togglePlay: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void; // off → all → one → off
  // Called when a song plays to its end: repeats it, or moves on.
  finishSong: () => void;
  // Start playing a list of songs (a playlist), from `startIndex` if given.
  playList: (songs: Song[], sourceId: string, startIndex?: number) => void;
  playNext: (song: Song) => void; // put a song first in the queue
  addToQueue: (song: Song) => void; // put a song last in the queue
  removeFromQueue: (songId: string) => void;
  clearQueue: () => void;
  moveInQueue: (from: number, to: number) => void; // for drag-to-reorder later
  skipNext: () => void; // the next song in the queue
  skipPrevious: () => void; // back to the start, or the song before
  setPosition: (seconds: number) => void;
};

// Pressing "previous" later than this into a song restarts it instead of
// going back a song (like Spotify and most players).
const RESTART_AFTER_SECONDS = 3;

// Placeholder: start with the first mock song playing and the rest queued.
const [firstSong, ...upNext] = getMockQueue();

export const usePlayerStore = create<PlayerState>()((set, get) => ({
  current: firstSong ?? null,
  queue: upNext,
  isPlaying: true,
  sourceId: null,
  shuffle: false,
  repeat: 'off',
  position: 0,
  history: [],

  // `set` merges the returned object into the state. Passing a function
  // gives you the current state, so the new value can depend on the old one.
  togglePlay: () => set(state => ({ isPlaying: !state.isPlaying })),

  // Turning shuffle on also mixes the songs up next, like Spotify.
  toggleShuffle: () =>
    set(state =>
      state.shuffle
        ? { shuffle: false }
        : { shuffle: true, queue: shuffled(state.queue) },
    ),

  cycleRepeat: () =>
    set(state => ({
      repeat:
        state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off',
    })),

  // Repeat one: the same song again. Otherwise the same as pressing next.
  finishSong: () => {
    if (get().repeat === 'one') {
      set({ position: 0 });
    } else {
      get().skipNext();
    }
  },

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
        position: 0,
        history: state.current ? [...state.history, state.current] : [],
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

  // The current song goes to the history and the first queued song plays.
  // With nothing queued, the music stops at the end of the current song,
  // unless repeat is on: then everything played so far starts over.
  skipNext: () =>
    set(state => {
      const [next, ...rest] = state.queue;
      if (!next) {
        const played = state.current
          ? [...state.history, state.current]
          : state.history;
        if (state.repeat === 'off' || played.length === 0) {
          return { isPlaying: false, position: 0 };
        }
        const [first, ...others] = played;
        return { current: first, queue: others, history: [], position: 0 };
      }
      return {
        current: next,
        queue: rest,
        position: 0,
        history: state.current ? [...state.history, state.current] : [],
      };
    }),

  // A few seconds in: start the song again. Right at the start: go back to
  // the song before, and put the current one back at the top of the queue.
  skipPrevious: () =>
    set(state => {
      const previous = state.history[state.history.length - 1];
      if (state.position > RESTART_AFTER_SECONDS || !previous) {
        return { position: 0 };
      }
      return {
        current: previous,
        history: state.history.slice(0, -1),
        queue: state.current ? [state.current, ...state.queue] : state.queue,
        position: 0,
      };
    }),

  setPosition: seconds => set({ position: seconds }),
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
