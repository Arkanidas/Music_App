import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { playbackSeconds } from '../player/audioEngine';
import { usePlayerStore } from '../store/playerStore';

const CHECK_MS = 400;
const RUN_SECONDS = 10; // how far ahead the clock is set each time
const MAX_OFF = 0.06; // seconds; you don't see less than this in the bars
const JUMP = 1; // seconds; more than this is a jump to another place

// The time in the song as an animated value, which runs smoothly instead of
// jumping every second. Animations can be tied to it, and then run on the
// phone's own drawing thread.
//
// It's compared with the real player a few times per second, and at once when you
// press something. If it's a little off, after a slow start for example, it
// runs a bit faster or slower for a second, so you never see it hop.
// `maxOff`: how far it may be off, in seconds.
export function usePlaybackClock(maxOff = MAX_OFF): Animated.Value {
  const clock = useRef(new Animated.Value(playbackSeconds())).current;
  useEffect(() => {
    let running = false;
    let from = 0; // the song's time…
    let since = 0; // …at this moment
    // What's on the screen, `passed` seconds later. Not quite the song's time
    // while it's catching up.
    let shownAfter = (passed: number) => passed;
    const check = () => {
      const now = playbackSeconds();
      const { isPlaying } = usePlayerStore.getState();
      const passed = running ? (Date.now() - since) / 1000 : 0;
      const shown = shownAfter(passed);
      const isRight =
        since > 0 &&
        running === isPlaying &&
        Math.abs(from + passed - now) < maxOff &&
        passed < RUN_SECONDS - 2;
      if (isRight) return;
      const isJump = since === 0 || Math.abs(shown - now) > JUMP;
      running = isPlaying;
      from = now;
      since = Date.now();
      if (isJump || !isPlaying) {
        clock.stopAnimation();
        clock.setValue(now);
      }
      if (!isPlaying) {
        shownAfter = () => now;
        return;
      }
      const start = isJump ? now : shown;
      const end = now + RUN_SECONDS;
      // In the first second it catches up, then it's exactly right.
      shownAfter = seconds =>
        seconds < 1 ? start + (now + 1 - start) * seconds : now + seconds;
      const path = shownAfter;
      Animated.timing(clock, {
        toValue: end,
        duration: RUN_SECONDS * 1000,
        // How much of the way from start to end is done.
        easing: part => (path(part * RUN_SECONDS) - start) / (end - start),
        useNativeDriver: true,
      }).start();
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    const unsubscribe = usePlayerStore.subscribe(check);
    return () => {
      clearInterval(timer);
      unsubscribe();
      clock.stopAnimation();
    };
  }, [clock, maxOff]);
  return clock;
}
