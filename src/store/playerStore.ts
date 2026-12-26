import { create } from 'zustand';
import { Song } from '../types/music';
import { shuffled } from '../utils/shuffle';

// The player's state, shared by every screen that needs it (the Queue page
// and the "Now playing" pill). Zustand is a small state library:
// `create` makes a hook, and any component calling it re-renders when the
// part of the state it reads changes.
//
// There are two lists of songs, and the music comes from one of them:
//
//  • Your queue: the songs you put on the Queue page. It starts at the top
//    with the play button there. Songs stay in it after they've played, so
//    it can always be started again.
//  • The main queue: what follows a song, album or playlist you picked
//    anywhere else. It isn't shown on the Queue page.
//
// A playlist fills the main queue too, but goes round and round: after its last
// song comes the first one again, until you pick something else.
//
// Picking a song somewhere else leaves your queue (which stays as it is);
// the play button on the Queue page goes back into it.
//
// This store only says what *should* be playing. player/audioEngine.ts
// watches it and makes the phone's audio player follow.
// Repeat: off, the whole queue again from the start, or the same song.
export type RepeatMode = 'off' | 'all' | 'one';

// Which songs can be played now. Normally all of them; without the Pi only the
// downloaded ones (player/offline.ts sets this). Next and previous pass over
// the others, and starting one calls `refuse` instead.
const rules = {
  canPlay: (_: Song): boolean => true,
  refuse: (_: Song): void => {},
};
export const setPlayRules = (changed: Partial<typeof rules>) =>
  Object.assign(rules, changed);
const canPlay = (song: Song) => rules.canPlay(song);

type PlayerState = {
  current: Song | null; // the song on the turntable
  queue: Song[]; // your queue: every song in it, also the played ones
  // The place in your queue that plays after the current song. Only counts
  // while the music comes from your queue (see isInQueue).
  nextIndex: number;
  upNext: Song[]; // the main queue: the songs still to come, in order
  isPlaying: boolean;
  // Where the music is playing from: QUEUE_ID, a playlist id, …, or null. The playlist
  // page uses it to show a pause button only on the playlist that's playing.
  sourceId: string | null;
  // Shuffle stays on or off until it's tapped again, on every page.
  shuffle: boolean;
  repeat: RepeatMode;
  position: number; // seconds into the current song
  // Main queue: the songs played before the current one, oldest first.
  history: Song[];
  // Main queue: start over after the last song, also with repeat off. On
  // while a playlist plays.
  loops: boolean;
  // Main queue: the playing song, if it was removed from the playlist. It
  // plays on, but doesn't come round again.
  leftOut: string | null;

  togglePlay: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void; // off → all → one → off
  // Called when a song plays to its end: repeats it, or moves on.
  finishSong: () => void;
  // Start playing a list of songs (an artist, an album), from `startIndex` if given.
  playList: (songs: Song[], sourceId: string, startIndex?: number) => void;
  // Plays a playlist, from the top or from the given place, and keeps going
  // round until something else is picked.
  playPlaylist: (songs: Song[], sourceId: string, startIndex?: number) => void;
  // Plays your queue, from the top or from the given song.
  startQueue: (songId?: string) => void;
  // Adds songs to the end of the main queue, unless something else than
  // `sourceId` was started in the meantime.
  addUpNext: (songs: Song[], sourceId: string) => void;
  // Takes a song out of the main queue, if that's playing `sourceId`. For a
  // song that was removed from the playlist. If it's playing now, it plays on.
  leaveOut: (songId: string, sourceId: string) => void;
  playNext: (song: Song) => void; // play a song right after the current one
  addToQueue: (song: Song) => void; // put a song last in your queue
  removeFromQueue: (songId: string) => void;
  clearQueue: () => void;
  moveInQueue: (from: number, to: number) => void; // drag to reorder
  skipNext: () => void; // the next song in whichever list is playing
  skipPrevious: () => void; // back to the start, or the song before
  stepBack: () => void; // always the song before
  setPosition: (seconds: number) => void;
};

// Pressing "previous" later than this into a song restarts it instead of
// going back a song (like Spotify and most players).
const RESTART_AFTER_SECONDS = 3;

// The sourceId of your own queue.
export const QUEUE_ID = 'queue';

// Is the music coming from your queue (and not from the main queue)?
export const isInQueue = (state: { sourceId: string | null }) =>
  state.sourceId === QUEUE_ID;

export const usePlayerStore = create<PlayerState>()((set, get) => ({
  current: null,
  queue: [],
  nextIndex: 0,
  upNext: [],
  isPlaying: false,
  sourceId: null,
  shuffle: false,
  repeat: 'off',
  position: 0,
  history: [],
  loops: false,
  leftOut: null,

  // `set` merges the returned object into the state. Passing a function
  // gives you the current state, so the new value can depend on the old one.
  togglePlay: () =>
    set(state => ({ isPlaying: state.current !== null && !state.isPlaying })),

  // Turning shuffle on also mixes the songs still to come, like Spotify.
  toggleShuffle: () =>
    set(state => {
      if (state.shuffle) return { shuffle: false };
      if (!isInQueue(state)) {
        return { shuffle: true, upNext: shuffled(state.upNext) };
      }
      return {
        shuffle: true,
        queue: [
          ...state.queue.slice(0, state.nextIndex),
          ...shuffled(state.queue.slice(state.nextIndex)),
        ],
      };
    }),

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
      let start =
        startIndex ??
        (state.shuffle ? Math.floor(Math.random() * songs.length) : 0);
      if (!canPlay(songs[start])) {
        // Picked by the user: say why not. Otherwise take the first that can.
        const other = startIndex === undefined ? songs.findIndex(canPlay) : -1;
        if (other < 0) {
          rules.refuse(songs[start]);
          return {};
        }
        start = other;
      }
      // Shuffle on: every other song, in random order.
      // Shuffle off: the songs after the chosen one, in playlist order.
      const rest = state.shuffle
        ? shuffled(songs.filter((_, i) => i !== start))
        : songs.slice(start + 1);
      return {
        current: songs[start],
        // A playlist can have the same song twice: only the first is kept.
        upNext: withoutDoubles(rest, songs[start].id),
        isPlaying: true,
        sourceId,
        loops: false,
        leftOut: null,
        position: 0,
        // "Previous" goes back to what you played before, but not into your
        // queue: picking this song left it.
        history:
          state.current && !isInQueue(state)
            ? [...state.history, state.current]
            : [],
      };
    }),

  // The songs before the chosen one count as played. So "previous" goes to the
  // one above it, and after the last song the whole playlist starts over.
  playPlaylist: (songs, sourceId, index) =>
    set(state => {
      const startIndex = index ?? Math.max(0, songs.findIndex(canPlay));
      const current = songs[startIndex];
      if (!current) return {};
      if (!canPlay(current)) {
        rules.refuse(current);
        return {};
      }
      const start = {
        current,
        sourceId,
        isPlaying: true,
        position: 0,
        leftOut: null,
      };
      const others = withoutDoubles(songs, current.id);
      if (state.shuffle) {
        // The chosen song, then all the others in random order.
        return { ...start, loops: true, history: [], upNext: shuffled(others) };
      }
      const before = withoutDoubles(songs.slice(0, startIndex), current.id);
      return {
        ...start,
        loops: true,
        history: before,
        upNext: others.slice(before.length),
      };
    }),

  startQueue: songId =>
    set(state => {
      const index = songId
        ? state.queue.findIndex(song => song.id === songId)
        : Math.max(0, state.queue.findIndex(canPlay));
      const song = state.queue[index];
      if (!song) return {};
      if (!canPlay(song)) {
        rules.refuse(song);
        return {};
      }
      return { ...queueAt(state.queue, index), isPlaying: true };
    }),

  addUpNext: (songs, sourceId) =>
    set(state => {
      if (state.sourceId !== sourceId || !state.current) return {};
      return {
        upNext: withoutDoubles([...state.upNext, ...songs], state.current.id),
      };
    }),

  leaveOut: (songId, sourceId) =>
    set(state => {
      if (state.sourceId !== sourceId) return {};
      const others = (list: Song[]) => list.filter(({ id }) => id !== songId);
      return {
        upNext: others(state.upNext),
        history: others(state.history),
        leftOut: state.current?.id === songId ? songId : state.leftOut,
      };
    }),

  // Goes into the list that's playing, so it really is the next song. When
  // nothing is playing yet, it goes to the top of your queue.
  playNext: song =>
    set(state => {
      if (state.current && !isInQueue(state)) {
        return {
          upNext: [song, ...state.upNext.filter(s => s.id !== song.id)],
        };
      }
      // Taken out first if it's already there, so it never shows up twice
      // (the queue list uses the song id as each row's key).
      const rest = withQueue(
        state,
        state.queue.filter(s => s.id !== song.id),
      );
      const queue = [...rest.queue];
      queue.splice(rest.nextIndex, 0, song);
      return { queue, nextIndex: rest.nextIndex };
    }),

  // A song that's already in the queue moves to the end, except the one
  // that's playing: moving that would skip everything in between.
  addToQueue: song =>
    set(state => {
      if (isInQueue(state) && state.current?.id === song.id) {
        if (state.queue.some(s => s.id === song.id)) return {};
      }
      return withQueue(state, [
        ...state.queue.filter(s => s.id !== song.id),
        song,
      ]);
    }),

  // Removing the song that's playing doesn't stop it.
  removeFromQueue: songId =>
    set(state =>
      withQueue(
        state,
        state.queue.filter(song => song.id !== songId),
      ),
    ),

  clearQueue: () => set({ queue: [], nextIndex: 0 }),

  moveInQueue: (from, to) =>
    set(state => {
      const queue = [...state.queue]; // copy, never change state in place
      const [moved] = queue.splice(from, 1); // take the song out…
      queue.splice(to, 0, moved); // …and put it back at its new position
      return withQueue(state, queue);
    }),

  // In your queue: one place further. Otherwise the current song goes to the
  // history and the first song of the main queue plays.
  // After the last song the music stops, unless repeat is on or a playlist is
  // playing: then the list starts over.
  skipNext: () =>
    set(state => {
      if (isInQueue(state)) {
        const index = nextInQueue(state);
        return index >= 0
          ? queueAt(state.queue, index)
          : { isPlaying: false, position: 0 };
      }
      // The songs that are passed over count as played, so they get their
      // turn when the list starts over.
      const next = state.upNext.findIndex(canPlay);
      if (next >= 0) {
        return {
          current: state.upNext[next],
          upNext: state.upNext.slice(next + 1),
          history: [...withCurrent(state), ...state.upNext.slice(0, next)],
          position: 0,
        };
      }
      const all = [...withCurrent(state), ...state.upNext];
      const first = startsOver(state) ? all.findIndex(canPlay) : -1;
      if (first < 0) return { isPlaying: false, position: 0 };
      return {
        current: all[first],
        upNext: withoutDoubles(all.slice(first + 1), all[first].id),
        history: all.slice(0, first),
        position: 0,
      };
    }),

  // A few seconds in: start the song again. Right at the start: go back to
  // the song before.
  skipPrevious: () => {
    if (get().position > RESTART_AFTER_SECONDS) set({ position: 0 });
    else get().stepBack();
  },

  stepBack: () =>
    set(state => {
      if (isInQueue(state)) {
        // The song before nextIndex is the current one, unless that was
        // removed from the queue while playing.
        const before = state.queue[state.nextIndex - 1];
        let index =
          state.nextIndex - (before?.id === state.current?.id ? 2 : 1);
        while (index >= 0 && !canPlay(state.queue[index])) index--;
        return index >= 0 ? queueAt(state.queue, index) : { position: 0 };
      }
      let place = state.history.length - 1;
      while (place >= 0 && !canPlay(state.history[place])) place--;
      const previous = state.history[place];
      if (!previous) return { position: 0 };
      const passed = state.history.slice(place + 1);
      // The current song goes back to the top of the main queue.
      const upNext =
        state.current && state.current.id !== state.leftOut
          ? [...passed, state.current, ...state.upNext]
          : [...passed, ...state.upNext];
      return {
        current: previous,
        history: state.history.slice(0, place),
        upNext: withoutDoubles(upNext, previous.id),
        position: 0,
      };
    }),

  setPosition: seconds => set({ position: seconds }),
}));

// Does the list start again after its last song?
const startsOver = (state: PlayerState) =>
  state.repeat !== 'off' || (state.loops && !isInQueue(state));

// Main queue: the songs played so far, the current one included.
const withCurrent = ({ history, current, leftOut }: PlayerState) =>
  current && current.id !== leftOut ? [...history, current] : history;

// The song that plays after the current one if nothing is pressed (null = the
// music stops). The audio engine loads it early, so there's no gap.
export function songAfter(state: PlayerState): Song | null {
  if (isInQueue(state)) return state.queue[nextInQueue(state)] ?? null;
  const next = state.upNext.find(canPlay);
  if (next || !startsOver(state)) return next ?? null;
  return withCurrent(state).find(canPlay) ?? null;
}

// Your queue: the place of the song after the current one. -1: there is none.
function nextInQueue(state: PlayerState): number {
  const { queue, nextIndex } = state;
  const next = queue.findIndex((song, i) => i >= nextIndex && canPlay(song));
  return next >= 0 || !startsOver(state) ? next : queue.findIndex(canPlay);
}

// Playing your queue at a certain place.
const queueAt = (queue: Song[], index: number) => ({
  current: queue[index],
  nextIndex: index + 1,
  sourceId: QUEUE_ID,
  position: 0,
  upNext: [], // the main queue is left behind
  history: [],
  loops: false,
});

// Your queue after a change (a song moved, added or removed), with nextIndex
// corrected so that the right song still follows the current one.
function withQueue(
  state: PlayerState,
  queue: Song[],
): { queue: Song[]; nextIndex: number } {
  if (!isInQueue(state)) return { queue, nextIndex: 0 };
  const placeOf = (song: Song | null) =>
    queue.findIndex(({ id }) => id === song?.id);
  const playing = placeOf(state.current);
  if (playing >= 0) return { queue, nextIndex: playing + 1 };
  // The playing song isn't in the queue any more: carry on with the first
  // song that came after it and is still there…
  for (const song of state.queue.slice(state.nextIndex)) {
    const place = placeOf(song);
    if (place >= 0) return { queue, nextIndex: place };
  }
  // …or, at the end, with whatever gets added after the last one before it.
  for (const song of state.queue.slice(0, state.nextIndex).reverse()) {
    const place = placeOf(song);
    if (place >= 0) return { queue, nextIndex: place + 1 };
  }
  return { queue, nextIndex: 0 };
}

// Keeps each song once, and leaves out the one that's playing.
function withoutDoubles(songs: Song[], playingId: string): Song[] {
  const seen = new Set([playingId]);
  return songs.filter(({ id }) => !seen.has(id) && seen.add(id));
}
