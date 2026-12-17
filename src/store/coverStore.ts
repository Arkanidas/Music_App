import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { fetchCustomCovers, uploadCustomCover } from '../api/covers';

// A cover made on the "Edit cover" page: a background colour and an icon.
// The colour is stored as a hex code, the icon as its id (the picture is
// looked up in coverOptions.ts). null = not picked.
export type CustomCover = {
  background: string | null; // e.g. "#7A25D0"
  iconId: string | null;
};

type CoverState = {
  covers: Record<string, CustomCover>; // playlist id → its custom cover
  saveCover: (playlistId: string, cover: CustomCover) => void;
  loadCovers: () => Promise<void>;
};

// The covers live in two places:
//  • on the phone (AsyncStorage), so they show instantly on start-up,
//    even without a connection to the Pi;
//  • on the server (api/covers.ts), so they belong to the user's account
//    and come back on a new phone or after reinstalling.
//
// `persist` is a zustand add-on that writes the store to AsyncStorage on
// every change and reads it back when the app starts.
export const useCoverStore = create<CoverState>()(
  persist(
    set => ({
      covers: {},

      // Shows the new cover straight away, then sends it to the server.
      // If that fails (e.g. offline), the cover is still kept on the phone.
      saveCover: (playlistId, cover) => {
        set(state => ({ covers: { ...state.covers, [playlistId]: cover } }));
        uploadCustomCover(playlistId, cover).catch(error =>
          console.warn('Could not save the cover on the server', error),
        );
      },

      // Gets the user's covers from the server. The server wins for every
      // playlist it knows; covers it doesn't have yet stay as they are.
      loadCovers: async () => {
        try {
          const fromServer = await fetchCustomCovers();
          set(state => ({ covers: { ...state.covers, ...fromServer } }));
        } catch (error) {
          console.warn('Could not load covers from the server', error);
        }
      },
    }),
    {
      name: 'custom-covers', // the key in AsyncStorage
      storage: createJSONStorage(() => AsyncStorage),
      // Only the data is saved, not the functions.
      partialize: state => ({ covers: state.covers }),
    },
  ),
);
