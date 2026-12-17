import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// The Pi the app is connected to. The login page will fill this in.
export type ServerInfo = {
  name: string; // shown in Settings, e.g. "Raspberry Pi"
  address: string; // e.g. "http://192.168.1.42:4533"
  username: string;
};

type ServerState = {
  server: ServerInfo;
  // The last ping time in ms. null = the Pi didn't answer;
  // undefined = not checked yet (right after the app starts).
  pingMs: number | null | undefined;
  setPing: (ms: number | null) => void;
};

export const useServerStore = create<ServerState>()(
  persist(
    set => ({
      // ⚠️ PLACEHOLDER until the login page exists.
      server: {
        name: 'Raspberry Pi',
        address: 'http://192.168.1.42:4533',
        username: 'Leon',
      },
      pingMs: undefined,
      setPing: ms => set({ pingMs: ms }),
    }),
    {
      name: 'server', // the key in AsyncStorage
      storage: createJSONStorage(() => AsyncStorage),
      // The server is remembered; the ping is measured fresh every start.
      partialize: state => ({ server: state.server }),
    },
  ),
);

// "http://192.168.1.42:4533" → "192.168.1.42", for showing in Settings.
export function hostOf(address: string): string {
  return address.replace(/^\w+:\/\//, '').replace(/[:/].*$/, '');
}
