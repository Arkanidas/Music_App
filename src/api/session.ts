import { md5 } from 'js-md5';
import 'react-native-get-random-values'; // adds crypto.getRandomValues
import { removeAllDownloads } from '../downloads/downloader';
import { deleteSongInfo } from '../downloads/files';
import { useCoverStore } from '../store/coverStore';
import { useFavouritesStore } from '../store/favouritesStore';
import { useGenresStore } from '../store/genresStore';
import { useHomeStore } from '../store/homeStore';
import { usePlayerStore } from '../store/playerStore';
import { usePlaylistStore } from '../store/playlistStore';
import { useRecentSearchesStore } from '../store/recentSearchesStore';
import { useRecommendationsStore } from '../store/recommendationsStore';
import { useServerStore } from '../store/serverStore';
import { cleanAddress, isSafe } from '../utils/address';
import { request, SubsonicError } from './subsonic';

// TypeScript doesn't know React Native has this (from the import above).
declare const globalThis: {
  crypto: { getRandomValues: (bytes: Uint8Array) => Uint8Array };
};

// Logging in and out.

// Checks the login with the Pi and remembers it. Throws an Error with a
// message for the user if it doesn't work.
export async function logIn(
  addressInput: string,
  username: string,
  password: string,
): Promise<void> {
  const address = cleanAddress(addressInput);
  if (!isSafe(address)) {
    throw new Error(
      'That address is not safe: others could read your login on the way. Use one that starts with https://, or Tailscale.',
    );
  }
  // The token replaces the password from here on; the password is forgotten.
  const salt = randomText();
  const token = md5(password + salt);
  const login = { address, username: username.trim(), salt, token };
  try {
    await request('ping', {}, { login, timeout: 8000 });
  } catch (error) {
    throw new Error(
      error instanceof SubsonicError
        ? error.message // e.g. "Wrong username or password"
        : `Can't reach Navidrome at ${address}. Is the Pi on, and is this phone on the same Wi-Fi (or Tailscale)?`,
    );
  }
  clearUserData(); // nothing from an earlier account may stay behind
  useServerStore.setState({
    server: { name: 'Raspberry Pi', ...login },
    pingMs: undefined,
  });
}

export function logOut() {
  useServerStore.setState({ server: null, pingMs: undefined });
  clearUserData();
}

// Gets everything the app keeps a copy of. Called on start-up, after logging
// in, and when the Pi is reachable again. If one part fails, the others
// still load and the old copy of that part stays.
export async function loadLibrary(): Promise<void> {
  await Promise.allSettled([
    useFavouritesStore.getState().load(),
    usePlaylistStore.getState().load(),
    useCoverStore.getState().loadCovers(),
    useHomeStore.getState().load(),
  ]);
}

// Sets every store with personal data back to how it starts out: empty.
function clearUserData() {
  removeAllDownloads();
  deleteSongInfo();
  usePlayerStore.setState(usePlayerStore.getInitialState());
  useFavouritesStore.setState(useFavouritesStore.getInitialState());
  usePlaylistStore.setState(usePlaylistStore.getInitialState());
  useCoverStore.setState(useCoverStore.getInitialState());
  useHomeStore.setState(useHomeStore.getInitialState());
  useGenresStore.setState(useGenresStore.getInitialState());
  useRecentSearchesStore.setState(useRecentSearchesStore.getInitialState());
  useRecommendationsStore.setState(useRecommendationsStore.getInitialState());
}

function randomText(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(12));
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}
