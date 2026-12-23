import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable } from 'react-native';
import { colors } from '../theme/colors';

type Props = {
  onRetry: () => Promise<unknown>; // the arrow spins until this is done
  accessibilityLabel: string;
};

const TURN_MS = 800; // one full turn of the arrow

// A small round arrow that tries something again. It spins while it's busy,
// and always finishes its turn, so you can see that your tap did something
// even when the answer comes back immediately.
export function RetryButton({ onRetry, accessibilityLabel }: Props) {
  const [busy, setBusy] = useState(false);
  const turn = useRef(new Animated.Value(0)).current; // 0 → 1 = one turn

  // If the button disappears mid-turn (it worked!), stop the animation.
  useEffect(() => () => turn.stopAnimation(), [turn]);

  const retry = () => {
    setBusy(true);
    let done = false;
    onRetry().finally(() => {
      done = true;
    });

    // Makes one turn, then another one if there's still no answer.
    const spin = () => {
      turn.setValue(0);
      Animated.timing(turn, {
        toValue: 1,
        duration: TURN_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return; // stopped, because the button disappeared
        if (done) setBusy(false);
        else spin();
      });
    };
    spin();
  };

  const rotate = turn.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Pressable
      onPress={retry}
      disabled={busy} // one try at a time
      hitSlop={12} // the icon is small, so taps just beside it count too
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy }}
      style={({ pressed }) => pressed && { opacity: 0.6 }}
    >
      <Animated.View style={{ transform: [{ rotate }] }}>
        <MaterialCommunityIcons
          name="refresh"
          size={18}
          color={colors.accentLight}
        />
      </Animated.View>
    </Pressable>
  );
}
