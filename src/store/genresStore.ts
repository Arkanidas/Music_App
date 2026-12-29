import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { SubsonicSong, toSong } from '../api/mappers';
import { request } from '../api/subsonic';

// The genres of songs that the app remembers from before their files had one
// (in Home, playlists, downloads…). They're looked up when such a song plays
// and kept on the phone, so they also work without a connection.

type GenresState = {
  songs: Record<string, string[]>; // song id → its genres
  lookUp: (songId: string) => Promise<void>;
};

export const useGenresStore = create<GenresState>()(
  persist(
    set => ({
      songs: {},
      // When the server has none either, nothing is kept: it's asked again
      // the next time the song plays.
      lookUp: async songId => {
        const answer = await request<{ song: SubsonicSong }>('getSong', {
          id: songId,
        });
        const { genre, genres = [] } = toSong(answer.song);
        const all = [...new Set([...(genre ? [genre] : []), ...genres])];
        if (all.length === 0) return;
        set(state => ({ songs: { ...state.songs, [songId]: all } }));
      },
    }),
    {
      name: 'genres',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ songs }) => ({ songs }),
    },
  ),
);
