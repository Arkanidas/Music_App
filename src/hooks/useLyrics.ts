import { useEffect, useState } from 'react';
import { fetchLyrics, Lyrics } from '../api/lyrics';
import { Song } from '../types/music';

type Result =
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'error' }
  | { status: 'ready'; lyrics: Lyrics };

// The lyrics of a song, looked up when it's shown.
export function useLyrics(song: Song): Result {
  const [answer, setAnswer] = useState<{ id: string; result: Result }>();
  useEffect(() => {
    let cancelled = false; // another song started before the answer came
    const done = (result: Result) => {
      if (!cancelled) setAnswer({ id: song.id, result });
    };
    fetchLyrics(song)
      .then(lyrics =>
        done(lyrics ? { status: 'ready', lyrics } : { status: 'none' }),
      )
      .catch(() => done({ status: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [song]);
  return answer?.id === song.id ? answer.result : { status: 'loading' };
}
