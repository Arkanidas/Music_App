import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

// Turns something round and round while `isTurning`. When that stops it stays
// at the angle it has, and later goes on from there. Returns the angle, for
// `transform: [{ rotate }]` on an Animated.View. The phone's graphics chip does
// the turning, so nothing is redrawn.
export function useTurning(isTurning: boolean, msPerTurn: number) {
  const turns = useRef(new Animated.Value(0)).current; // 1 = one full turn
  useEffect(() => {
    if (!isTurning) return;
    let running = true;
    // One more full turn from wherever it is now, then again, forever.
    const spin = () =>
      turns.stopAnimation(from => {
        if (!running) return;
        Animated.timing(turns, {
          toValue: from + 1,
          duration: msPerTurn,
          easing: Easing.linear,
          useNativeDriver: true,
        }).start(({ finished }) => finished && spin());
      });
    spin();
    return () => {
      running = false;
      turns.stopAnimation(); // stays where it is
    };
  }, [isTurning, msPerTurn, turns]);

  return turns.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
}
