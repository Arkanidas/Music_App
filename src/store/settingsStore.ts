import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { arePlaylistsShared, setPlaylistsShared } from '../api/sharing';

export type DownloadQuality = 'high' | 'saver';

// What each quality means when a song is downloaded. Navidrome converts
// ("transcodes") the song to this bitrate on the Pi before sending it:
//   GET /rest/stream?id=<songId>&format=mp3&maxBitRate=320   (or 128)
// 128 kbps files are about 40% the size of 320 kbps ones.
export const DOWNLOAD_BITRATE: Record<DownloadQuality, number> = {
  high: 320,
  saver: 128,
};

type SettingsState = {
  downloadQuality: DownloadQuality;
  sharePlaylists: boolean;
  setDownloadQuality: (quality: DownloadQuality) => void;
  setSharePlaylists: (share: boolean) => void;
  // Sets the switch to how the playlists really are on the Pi.
  loadSharing: () => Promise<void>;
};

// The user's choices on the Settings page, kept on the phone so they
// survive restarts.
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      downloadQuality: 'high',
      sharePlaylists: false,

      setDownloadQuality: quality => set({ downloadQuality: quality }),

      // Flips the switch straight away, then updates the playlists on the
      // Pi. If that fails, the switch flips back so it never shows a
      // setting the server doesn't have.
      setSharePlaylists: share => {
        const before = get().sharePlaylists;
        set({ sharePlaylists: share });
        setPlaylistsShared(share).catch(error => {
          console.warn('Could not change playlist sharing', error);
          set({ sharePlaylists: before });
        });
      },

      loadSharing: async () => {
        const shared = await arePlaylistsShared();
        if (shared !== null) set({ sharePlaylists: shared });
      },
    }),
    {
      name: 'settings', // the key in AsyncStorage
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({
        downloadQuality: state.downloadQuality,
        sharePlaylists: state.sharePlaylists,
      }),
    },
  ),
);
