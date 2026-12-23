import { useCallback } from 'react';
import { fetchAlbum } from '../api/library';
import { playAlbumSongs } from '../player/mainQueue';
import { useToastStore } from '../store/toastStore';

// Returns a function that plays an album from its id. Lists of albums don't
// include the songs, so those are loaded first.
export function usePlayAlbum() {
  return useCallback(async (album: { id: string; title: string }) => {
    try {
      const { songs } = await fetchAlbum(album.id);
      playAlbumSongs(songs, album.id);
    } catch {
      useToastStore
        .getState()
        .showToast({ name: album.title, message: "couldn't be loaded" });
    }
  }, []);
}
