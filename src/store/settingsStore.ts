import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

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
  setDownloadQuality: (quality: DownloadQuality) => void;
};

// The user's choices on the Settings page, kept on the phone so they
// survive restarts.
export const useSettingsStore = create<SettingsState>()(
  persist(
    set => ({
      downloadQuality: 'high',

      setDownloadQuality: quality => set({ downloadQuality: quality }),
    }),
    {
      name: 'settings', // the key in AsyncStorage
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({
        downloadQuality: state.downloadQuality,
      }),
    },
  ),
);
