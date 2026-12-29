import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

const SOFT_MS = 800; // how long getting going and coming to a halt take
const LONG = 600; // seconds per animation; then the next one follows

// A clock for moving backgrounds: counts seconds while `isFlowing`, and
// stands still otherwise. It speeds up and slows down softly. Everything in a
// background can hang on this one clock, and the phone's own animation
// thread runs it, so busy JavaScript never makes it stutter.
export function useFlow(isFlowing: boolean): Animated.Value {
  const time = useRef(new Animated.Value(0)).current;
  const hasFlowed = useRef(false);

  useEffect(() => {
    let current = true;
    const run = (seconds: number, ms: number, easing: (t: number) => number) =>
      new Promise<void>(resolve =>
        time.stopAnimation(from => {
          if (!current) return;
          Animated.timing(time, {
            toValue: from + seconds,
            duration: ms,
            easing,
            useNativeDriver: true,
          }).start(({ finished }) => finished && current && resolve());
        }),
      );
    // Speeding up and slowing down cover half the distance of full speed.
    const half = SOFT_MS / 2000;

    if (isFlowing) {
      hasFlowed.current = true;
      const flow = (): Promise<void> =>
        run(LONG, LONG * 1000, Easing.linear).then(flow);
      run(half, SOFT_MS, Easing.in(Easing.quad)).then(flow);
    } else if (hasFlowed.current) {
      run(half, SOFT_MS, Easing.out(Easing.quad));
    }
    return () => {
      current = false;
    };
  }, [isFlowing, time]);

  // Stop for good when the page closes.
  useEffect(() => () => time.stopAnimation(), [time]);

  return time;
}
