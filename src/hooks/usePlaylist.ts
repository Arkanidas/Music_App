import { useEffect, useState } from 'react';
import { fetchPlaylist, PlaylistWithSongs } from '../api/library';

type Result = {
  playlist: PlaylistWithSongs | null;
  loading: boolean;
  error: boolean; // true when loading failed (e.g. the Pi is offline)
};

// Loads a playlist by id and re-loads when the id changes.
// Screens just call usePlaylist(id) and draw whatever comes back.
export function usePlaylist(playlistId: string): Result {
  const [result, setResult] = useState<Result>({
    playlist: null,
    loading: true,
    error: false,
  });

  useEffect(() => {
    // If the id changes (or the screen closes) before the answer arrives,
    // the old answer is ignored instead of overwriting the new one.
    let cancelled = false;
    setResult({ playlist: null, loading: true, error: false });
    fetchPlaylist(playlistId)
      .then(playlist => {
        if (!cancelled) setResult({ playlist, loading: false, error: false });
      })
      .catch(() => {
        if (!cancelled)
          setResult({ playlist: null, loading: false, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [playlistId]);

  return result;
}
