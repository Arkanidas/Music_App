import { useEffect, useState } from 'react';
import { getWave } from '../player/waves';
import { songAfter, usePlayerStore } from '../store/playerStore';
import { useServerStore } from '../store/serverStore';
import { Wave } from '../utils/wave';

// The measured sound of a song, or null until it's there. Gets the next song
// in the queue ready too, so its bars show as soon as it starts.
export function useWave(songId: string): Wave | null {
  const [answer, setAnswer] = useState<{ id: string; wave: Wave }>();
  const nextId = usePlayerStore(state => songAfter(state)?.id);
  // The phone lost the Pi and found it again: worth another try.
  const online = useServerStore(state => state.pingMs !== null);

  useEffect(() => {
    let cancelled = false; // another song started before the answer came
    getWave(songId)
      .then(wave => !cancelled && setAnswer({ id: songId, wave }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [songId, online]);

  useEffect(() => {
    if (nextId) getWave(nextId).catch(() => {});
  }, [nextId, online]);

  return answer?.id === songId ? answer.wave : null;
}
