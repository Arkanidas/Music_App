import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

const BARS = 4;
const STEP_MS = 120; // a new level every 120 ms, eased into
const RESTING = 0.2; // bar height when paused (20%)

// The heights of the 4 equalizer bars, from 0 to 1, as Animated values.
//
// ⚠️ The levels are made up for now: nothing is actually playing yet, so
// there's no sound to measure. They move like music does: the first bar
// (the bass) pulses on a steady beat, the others jump around more. The
// pattern depends on the song, so each song moves a bit differently.
// When playback is added, these levels can be replaced by the real ones
// (a player library that reports the sound's loudness per frequency band).
export function useEqualizer(isPlaying: boolean, songId: string | undefined) {
  const levels = useRef(
    Array.from({ length: BARS }, () => new Animated.Value(RESTING)),
  ).current;

  useEffect(() => {
    const ease = (bar: Animated.Value, toValue: number) =>
      Animated.timing(bar, {
        toValue,
        duration: STEP_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();

    if (!isPlaying) {
      levels.forEach(bar => ease(bar, RESTING));
      return;
    }

    // A small pseudo-random generator seeded by the song id, so the same
    // song always gets the same "feel" (tempo and how jumpy it is).
    let seed = [...(songId ?? 'x')].reduce((s, c) => s + c.charCodeAt(0), 0);
    const random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const beatEvery = 3 + Math.floor(random() * 3); // a beat every 3–5 steps
    let step = 0;

    const timer = setInterval(() => {
      step++;
      const onBeat = step % beatEvery === 0;
      levels.forEach((bar, i) => {
        const level =
          i === 0
            ? onBeat
              ? 0.9 + random() * 0.1 // the bass hits on the beat…
              : 0.3 + random() * 0.3 // …and drops in between
            : 0.25 + random() * (onBeat ? 0.75 : 0.55);
        ease(bar, level);
      });
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [isPlaying, songId, levels]);

  return levels;
}
