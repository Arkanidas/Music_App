import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// The Pi the app is logged in to. The password itself is never kept, only a
// token made from it (see logIn in api/session.ts).
export type ServerInfo = {
  name: string; // shown in Settings, e.g. "Raspberry Pi"
  address: string; // e.g. "http://192.168.0.37:4533"
  username: string;
  salt: string; // a random text…
  token: string; // …and md5(password + salt), which proves you know the password
};

type ServerState = {
  server: ServerInfo | null; // null = not logged in: the login page shows
  // The last ping time in ms. null = the Pi didn't answer;
  // undefined = not checked yet (right after the app starts).
  pingMs: number | null | undefined;
  setPing: (ms: number | null) => void;
};

// The login is kept in the phone's encrypted storage (Android Keystore /
// iOS Keychain) instead of AsyncStorage, because the token gives access to
// the account. It can be read straight away, so the app knows on its first
// frame whether to show the login page.
const secureStorage = createJSONStorage<{ server: ServerInfo | null }>(() => ({
  getItem: key => SecureStore.getItem(key),
  setItem: (key, value) => SecureStore.setItem(key, value),
  removeItem: key => SecureStore.deleteItemAsync(key),
}));

export const useServerStore = create<ServerState>()(
  persist(
    set => ({
      server: null,
      pingMs: undefined,
      setPing: ms => set({ pingMs: ms }),
    }),
    {
      name: 'login', // the key in the encrypted storage
      storage: secureStorage,
      // The login is remembered; the ping is measured fresh every start.
      partialize: state => ({ server: state.server }),
    },
  ),
);

// "http://192.168.0.37:4533" → "192.168.0.37", for showing in Settings.
export function hostOf(address: string): string {
  return address.replace(/^\w+:\/\//, '').replace(/[:/].*$/, '');
}
