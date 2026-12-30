import { useEffect, useMemo, useState } from 'react';
import { Animated } from 'react-native';
import { getBeat } from '../player/waves';
import { useServerStore } from '../store/serverStore';
import { Beat } from '../utils/beat';
import { usePlaybackClock } from './usePlaybackClock';

const MAX_OFF = 0.03; // seconds; the eye notices when a kick is later than this

export type LiveBeat = {
  // Counts the beats of the song: 12.5 is halfway between beats 12 and 13.
  count: Animated.AnimatedInterpolation<number>;
  // How hard the drum hits at this moment, 0–1. 0 where it's silent.
  kick: Animated.AnimatedInterpolation<number>;
};

// The beat of the playing song, to tie animations to. It follows the song
// itself, so it's also right after a jump and stands still during a pause.
// null until the song has been listened to, or when it has no beat.
export function useBeat(songId: string | null): LiveBeat | null {
  const [answer, setAnswer] = useState<{ id: string; beat: Beat | null }>();
  const online = useServerStore(state => state.pingMs !== null);
  const clock = usePlaybackClock(MAX_OFF);

  useEffect(() => {
    if (!songId) return;
    let cancelled = false; // another song started before the answer came
    getBeat(songId)
      .then(beat => !cancelled && setAnswer({ id: songId, beat }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [songId, online]);

  const beat = answer?.id === songId ? answer?.beat : null;
  return useMemo(() => {
    if (!beat) return null;
    const { bpm, times, kicks } = beat;
    return {
      count: clock.interpolate({
        inputRange: times,
        outputRange: times.map((_, i) => i),
        extrapolate: 'clamp',
      }),
      // Nothing moves before the first beat and after the last one.
      kick: clock.interpolate({
        inputRange: [
          times[0] - 0.02,
          ...times,
          times[times.length - 1] + 60 / bpm,
        ],
        outputRange: [0, ...kicks, 0],
        extrapolate: 'clamp',
      }),
    };
  }, [beat, clock]);
}
