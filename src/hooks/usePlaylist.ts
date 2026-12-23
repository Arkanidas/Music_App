import { useEffect, useState } from 'react';
import { fetchPlaylist, LIKED_ID, PlaylistWithSongs } from '../api/library';
import { useFavouritesStore } from '../store/favouritesStore';
import { usePlaylistStore } from '../store/playlistStore';

type Result = {
  playlist: PlaylistWithSongs | null;
  loading: boolean;
  error: boolean; // true when loading failed (e.g. the Pi is offline)
};

// Loads a playlist by id and re-loads when the id changes, or when the user
// adds or removes a song in it.
// Screens just call usePlaylist(id) and draw whatever comes back.
export function usePlaylist(playlistId: string): Result {
  const [result, setResult] = useState<Result>({
    playlist: null,
    loading: true,
    error: false,
  });

  // Goes up once the server has saved a change to this playlist.
  const edits = usePlaylistStore(state => state.revision[playlistId]);
  const likes = useFavouritesStore(state => state.revision);
  const revision = playlistId === LIKED_ID ? likes : edits;

  useEffect(() => {
    // If the id changes (or the screen closes) before the answer arrives,
    // the old answer is ignored instead of overwriting the new one.
    let cancelled = false;
    // Re-loading the same playlist keeps the old songs on screen meanwhile,
    // so the page doesn't blink.
    setResult(old =>
      old.playlist?.id === playlistId
        ? old
        : { playlist: null, loading: true, error: false },
    );
    fetchPlaylist(playlistId)
      .then(playlist => {
        if (!cancelled) setResult({ playlist, loading: false, error: false });
      })
      .catch(() => {
        if (cancelled) return;
        // Re-loading failed: keep showing what we have.
        setResult(old =>
          old.playlist ? old : { playlist: null, loading: false, error: true },
        );
      });
    return () => {
      cancelled = true;
    };
  }, [playlistId, revision]);

  return result;
}
