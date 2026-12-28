import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';

const SIZE = 28;
const HEART = '#F0ABFC';
const GROW = 2.4; // how many times bigger the outline gets
const BURST_MS = 600;

type Props = {
  isFavourite: boolean;
  onPress: () => void;
};

// The ♥ on the player page. Liking a song sends out a second heart, only the
// outline, which grows and fades until it's gone. Taking the like away doesn't.
export function HeartButton({ isFavourite, onPress }: Props) {
  // 0 = the outline sits on the heart, 1 = it's gone (also when at rest).
  const burst = useRef(new Animated.Value(1)).current;

  const press = () => {
    onPress();
    if (isFavourite) {
      burst.setValue(1); // no animation, and stop one that's still going
      return;
    }
    burst.setValue(0);
    Animated.timing(burst, {
      toValue: 1,
      duration: BURST_MS,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const scale = burst.interpolate({
    inputRange: [0, 1],
    outputRange: [1, GROW],
  });
  const opacity = burst.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 0],
  });

  return (
    <Pressable
      onPress={press}
      hitSlop={8}
      style={styles.button}
      accessibilityRole="button"
      accessibilityLabel={
        isFavourite ? 'Remove from favourites' : 'Add to favourites'
      }
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.outline, { opacity, transform: [{ scale }] }]}
      >
        <MaterialCommunityIcons
          name="heart-outline"
          size={SIZE}
          color={HEART}
        />
      </Animated.View>
      <MaterialCommunityIcons
        name={isFavourite ? 'heart' : 'heart-outline'}
        size={SIZE}
        color={isFavourite ? HEART : colors.textSecondary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Exactly on top of the heart itself.
  outline: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
