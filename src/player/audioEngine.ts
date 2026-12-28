import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AudioPlaylist,
  AudioPlaylistStatus,
  createAudioPlaylist,
  setAudioModeAsync,
} from 'expo-audio';
import { AppState } from 'react-native';
import { checkServer } from '../api/server';
import { scrobble } from '../api/stats';
import { coverUrl, streamUrl } from '../api/subsonic';
import { forgetSong } from '../downloads/downloader';
import { coverUri, songUri } from '../downloads/files';
import { useHomeStore } from '../store/homeStore';
import { songAfter, usePlayerStore } from '../store/playerStore';
import { usePlaysStore } from '../store/playsStore';
import { useServerStore } from '../store/serverStore';
import { useToastStore } from '../store/toastStore';
import { Song } from '../types/music';
import { wait } from '../utils/wait';
import { followOffline } from './offline';

// Makes the sound. The player store says what should be playing; this file
// makes the phone's audio player (expo-audio) do that, and reports back what
// really happens:
//
//   a button → playerStore changes → follow()   → the audio player
//   the audio player → onStatus()  → playerStore → the screen redraws
//
// The second direction is for everything that doesn't start in the app: the
// seconds ticking, a song ending, the lock screen's buttons, headphones
// being unplugged, or a phone call.
//
// The audio player has its own short playlist: the songs played so far, the
// current one, and the one after it. Having the next song in there means it
// loads early and starts without a gap, even with the screen off.

type State = ReturnType<typeof usePlayerStore.getState>;

let player: AudioPlaylist | null = null; // null: nothing loaded yet
let loaded: string[] = []; // the ids of the songs in the player's playlist
let index = 0; // which of them is playing

// True while onStatus() is changing the store, so follow() doesn't send the
// player's own news back to it as an order.
let reporting = false;
function report(change: () => void) {
  reporting = true;
  change();
  reporting = false;
}

// When we last told the player something. Right after that it can still send
// a report from before the order, which must not undo it.
let lastOrder = 0;
const SETTLE_MS = 700;

// When the player's playlist was last emptied to start another song. The
// player reports that as "the song just finished", which it didn't.
let lastCleared = 0;

// The Pi's address when the player was made (see recover).
let loadedFrom: string | undefined;
const addressNow = () => useServerStore.getState().server?.address;
const NETWORK_CHANGE_MS = 4000;

// Where the song is right now, more exactly than the store's whole seconds.
// For everything that moves along with the music.
export function playbackSeconds(): number {
  const { current, position } = usePlayerStore.getState();
  if (!player || loaded[index] !== current?.id) return position;
  const seconds = player.currentTime;
  // Just jumped to another place, and the player isn't there yet.
  const isOnItsWay =
    Date.now() - lastOrder < SETTLE_MS && Math.abs(seconds - position) > 1.5;
  return isOnItsWay ? position : seconds;
}

// ─── The store → the audio player ───────────────────────────────────────────

function follow(state: State, before: State) {
  const { current, isPlaying } = state;
  if (!current) {
    unload();
    return;
  }
  if (!player) {
    // Nothing is loaded until the first time play is pressed.
    if (isPlaying) load(state);
    return;
  }

  const changedSong = loaded[index] !== current.id;
  if (changedSong) {
    moveTo(current);
    player.updateLockScreenMetadata(describe(current));
  }
  if (changedSong || state.loopSong !== before.loopSong) {
    player.loop = state.loopSong ? 'single' : 'none';
  }
  if (changedSong || songAfter(state) !== songAfter(before)) {
    prepareNext(state);
  }

  if (changedSong || isPlaying !== before.isPlaying) {
    lastOrder = Date.now();
    if (isPlaying) player.play();
    else player.pause();
  }
  // The position was changed by the app: the user dragged the waveform, or
  // the song starts over.
  if (!changedSong && !reporting && state.position !== before.position) {
    lastOrder = Date.now();
    player.seekTo(state.position).catch(() => {});
  }
}

// Makes a new audio player with the current song (and the one after it).
function load(state: State) {
  const { current, position, isPlaying } = state;
  if (!current) return;
  player = createAudioPlaylist({
    sources: [sourceOf(current)],
    updateInterval: 500,
    loop: state.loopSong ? 'single' : 'none',
  });
  loaded = [current.id];
  loadedFrom = addressNow();
  index = 0;
  lastOrder = Date.now();
  player.addListener('playlistStatusUpdate', onStatus);
  prepareNext(state);
  // Shows the player on the lock screen and keeps the app awake while it
  // plays. Only once per player: doing it again for every song would restart
  // Android's background service, which isn't always allowed with the screen
  // off. Song changes only update the text and the cover.
  player.setActiveForLockScreen(true, describe(current), {
    showNextTrack: true,
    showPreviousTrack: true,
  });
  if (position > 0) player.seekTo(position).catch(() => {});
  if (isPlaying) player.play();
}

function unload() {
  if (!player) return;
  player.removeAllListeners('playlistStatusUpdate');
  player.pause();
  player.destroy(); // takes it off the lock screen…
  player.release(); // …and frees the phone's audio decoder
  player = null;
  loaded = [];
  index = 0;
}

// Switches to another song. The next and previous ones are already in the
// player's playlist; for any other song the playlist is started over.
function moveTo(song: Song) {
  if (!player) return;
  lastOrder = Date.now();
  if (loaded[index + 1] === song.id) {
    index += 1;
    player.next();
  } else if (index > 0 && loaded[index - 1] === song.id) {
    index -= 1;
    player.previous();
  } else {
    lastCleared = Date.now();
    player.clear();
    player.add(sourceOf(song));
    loaded = [song.id];
    index = 0;
  }
}

// Makes sure the right song is waiting after the current one, for when the
// queue was changed.
function prepareNext(state: State) {
  if (!player) return;
  const next = songAfter(state);
  const isRight =
    loaded.length === index + (next ? 2 : 1) &&
    (!next || loaded[index + 1] === next.id);
  if (isRight) return;
  while (loaded.length > index + 1) {
    loaded.pop();
    player.remove(loaded.length);
  }
  if (next) {
    loaded.push(next.id);
    player.add(sourceOf(next));
  }
}

// What the lock screen shows about a song.
const describe = (song: Song) => ({
  title: song.title,
  artist: song.artist,
  albumTitle: song.album,
  artworkUrl:
    (song.coverArt &&
      (coverUri(song.coverArt) ?? coverUrl(song.coverArt, 300))) ||
    undefined,
});

// ─── The audio player → the store ───────────────────────────────────────────

function onStatus(status: AudioPlaylistStatus & { error?: unknown }) {
  if (!player) return;
  if (status.error) {
    recover();
    return;
  }

  // Another song started: the last one ended, or next/previous was pressed
  // on the lock screen. Asks the player itself, because a report can be a
  // moment old.
  const now = player.currentIndex;
  if (now !== index && now >= 0 && now < loaded.length) {
    const forward = now > index;
    index = now;
    report(() => {
      const { skipNext, stepBack } = usePlayerStore.getState();
      if (forward) skipNext();
      else stepBack();
    });
    const { current } = usePlayerStore.getState();
    if (current) player.updateLockScreenMetadata(describe(current));
    return;
  }

  // The last song in the queue ended.
  if (status.didJustFinish && Date.now() - lastCleared > SETTLE_MS) {
    usePlayerStore.getState().finishSong();
    return;
  }

  if (Date.now() - lastOrder < SETTLE_MS) {
    checkAgainSoon();
    return;
  }

  const { isPlaying, position, current } = usePlayerStore.getState();
  // Paused or resumed from outside the app.
  if (status.isLoaded && !status.isBuffering && status.playing !== isPlaying) {
    report(() => usePlayerStore.setState({ isPlaying: status.playing }));
  }
  const seconds = Math.floor(status.currentTime);
  if (seconds !== position) {
    report(() => usePlayerStore.setState({ position: seconds }));
  }
  if (current && status.playing) countListening(current, seconds);
}

// A report that came too soon after an order was ignored. While paused no new
// ones come, so ask for the status once more a little later.
let recheck: ReturnType<typeof setTimeout> | undefined;
function checkAgainSoon() {
  clearTimeout(recheck);
  recheck = setTimeout(() => {
    if (player) onStatus(player.currentStatus);
  }, SETTLE_MS);
}

// ─── When a song can't be played ────────────────────────────────────────────

// Songs the phone couldn't play as they are: the Pi converts those to mp3.
const toConvert = new Set<string>();
// File types Android and iOS don't support at all.
const UNSUPPORTED = ['wma', 'ape', 'wv', 'dsf', 'dff', 'mpc', 'tta'];

// The downloaded file if there is one, also when the Pi is reachable: that
// saves the Pi and the Wi-Fi some work.
function sourceOf(song: Song) {
  const file = songUri(song.id);
  if (file) return { uri: file, name: song.title };
  const convert =
    toConvert.has(song.id) || UNSUPPORTED.includes(song.suffix ?? '');
  return { uri: streamUrl(song.id, convert), name: song.title };
}

// After an error the audio player is of no more use, so it's thrown away. If
// the Pi moved to its other address, go on from there. If it still answers at the
// same one, the file itself must be the problem: try it again, converted.
// Otherwise the connection is gone: go on with the next song that's
// downloaded, or pause where we are.
async function recover() {
  const song = usePlayerStore.getState().current;
  const address = loadedFrom;
  unload();
  if (!song) return;
  await checkServer();
  if (useServerStore.getState().pingMs === null) {
    // Going from Wi-Fi to mobile data takes the phone a moment.
    await wait(NETWORK_CHANGE_MS);
    await checkServer();
  }
  const online = useServerStore.getState().pingMs !== null;
  const hasMoved = online && addressNow() !== address;
  // The downloaded file is broken: get it again, and stream it meanwhile. Only
  // when the Pi answers, so a file is never thrown away without a new one.
  if (online && !hasMoved && songUri(song.id)) forgetSong(song.id);
  const state = usePlayerStore.getState();
  // Meanwhile something else was started or paused: nothing left to fix.
  if (player || !state.isPlaying || state.current?.id !== song.id) return;
  if (hasMoved || (online && !toConvert.has(song.id))) {
    if (!hasMoved) toConvert.add(song.id);
    load(state);
    return;
  }
  const next = songAfter(state);
  if (!online && next && next.id !== song.id) {
    state.skipNext(); // follow() starts it
    return;
  }
  usePlayerStore.setState({ isPlaying: false });
  useToastStore.getState().showToast({
    name: song.title,
    message: online ? "can't be played" : 'stopped: the Pi is offline',
  });
}

// ─── Counting plays ─────────────────────────────────────────────────────────

// Tells Navidrome when a song starts, and once more when half of it (or 4
// minutes) was really listened to: that counts as a play. The same rule as
// Last.fm. Skipping ahead doesn't count as listening.
const listening = { songId: '', heard: 0, last: 0, counted: false };

function countListening(song: Song, seconds: number) {
  if (listening.songId !== song.id) {
    Object.assign(listening, {
      songId: song.id,
      heard: 0,
      last: seconds,
      counted: false,
    });
    scrobble(song.id, false).catch(() => {});
  }
  const step = seconds - listening.last;
  listening.last = seconds;
  if (step > 0 && step <= 3) listening.heard += step;
  // Back at the start after it counted (loop): a new round.
  if (step < 0 && seconds <= 1 && listening.counted) {
    listening.heard = 0;
    listening.counted = false;
  }
  if (
    !listening.counted &&
    listening.heard >= Math.min(song.duration / 2, 240)
  ) {
    listening.counted = true;
    scrobble(song.id, true)
      .then(() => {
        usePlaysStore.getState().played(song.id);
        return useHomeStore.getState().loadRecent();
      })
      .catch(() => {});
  }
}

// ─── Remembering where you were ─────────────────────────────────────────────

// Saves the current song and both queues on the phone, so the pill is still there
// (paused) after closing the app.
const KEY = 'player';
const MAX_SAVED = 500; // songs; keeps the saved text small
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function save() {
  const { current, queue, upNext, history, nextIndex, ...rest } =
    usePlayerStore.getState();
  const { sourceId, shuffle, loopSong, loops, position } = rest;
  const { order, queueOrder } = rest;
  const saved = {
    current,
    queue: queue.slice(0, MAX_SAVED),
    nextIndex,
    upNext: upNext.slice(0, MAX_SAVED),
    history: history.slice(-MAX_SAVED), // the last ones
    sourceId,
    shuffle,
    loopSong,
    loops,
    position,
    // Half an order would put songs in the wrong place, so then none.
    order: order.length > MAX_SAVED ? [] : order,
    queueOrder: queueOrder && queueOrder.slice(0, MAX_SAVED),
  };
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
}

async function restore() {
  const saved = await AsyncStorage.getItem(KEY);
  // Don't replace a song that was started in the meantime.
  if (saved && !usePlayerStore.getState().current) {
    usePlayerStore.setState(JSON.parse(saved));
  }
}

// ─── Start ──────────────────────────────────────────────────────────────────

// Called once, in App.tsx. Returns a function that stops everything.
export function startAudioEngine(): () => void {
  setAudioModeAsync({
    shouldPlayInBackground: true, // keep playing with the screen off
    playsInSilentMode: true, // also with the iPhone's silent switch on
    interruptionMode: 'doNotMix', // pause other apps' music, and be paused
  }).catch(error => console.warn('Could not set up audio', error));
  restore().catch(() => {});
  // The song that was waiting after this one may not be the right one any more.
  const stopOffline = followOffline(() => {
    if (player) prepareNext(usePlayerStore.getState());
  });

  // The Pi moved to its other address: get the waiting song from there. (The one
  // that's playing carries on with what it has, see recover.)
  const stopMoving = useServerStore.subscribe((state, before) => {
    if (state.server?.address === before.server?.address) return;
    if (!player || loaded.length <= index + 1) return;
    loaded.pop();
    player.remove(loaded.length);
    prepareNext(usePlayerStore.getState());
  });

  const stopFollowing = usePlayerStore.subscribe((state, before) => {
    follow(state, before);
    // Not on every second that passes, only when something else changed.
    if (
      state.current !== before.current ||
      state.queue !== before.queue ||
      state.upNext !== before.upNext ||
      state.sourceId !== before.sourceId ||
      state.isPlaying !== before.isPlaying ||
      state.shuffle !== before.shuffle ||
      state.loopSong !== before.loopSong
    ) {
      clearTimeout(saveTimer);
      // Android stops timers while the app is in the background.
      if (AppState.currentState === 'active')
        saveTimer = setTimeout(save, 1000);
      else save();
    }
  });
  return () => {
    stopMoving();
    stopFollowing();
    stopOffline();
    clearTimeout(recheck);
    unload();
    // So the app doesn't say it's playing when it's opened again.
    usePlayerStore.setState({ isPlaying: false });
  };
}
