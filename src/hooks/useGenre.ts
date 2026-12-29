import { useEffect } from 'react';
import { Genre, genreOf } from '../genres';
import { useGenresStore } from '../store/genresStore';
import { Song } from '../types/music';

// The look of the player for a song (see src/genres), or null for the normal
// one. If the app doesn't know the song's genre, it asks the server.
export function useGenre(song: Song | null): Genre | null {
  const known = useGenresStore(state => (song ? state.songs[song.id] : null));
  const songId = song?.id;
  const isUnknown = !!song && !song.genre && !song.genres?.length && !known;

  useEffect(() => {
    if (!songId || !isUnknown) return;
    // No connection: it just keeps the normal look.
    useGenresStore
      .getState()
      .lookUp(songId)
      .catch(() => {});
  }, [songId, isUnknown]);

  if (!song) return null;
  return genreOf(known ? { ...song, genres: known } : song);
}
