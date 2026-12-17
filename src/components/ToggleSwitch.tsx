import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';

type Props = {
  value: boolean;
  onChange: (value: boolean) => void;
  accessibilityLabel: string;
};

const WIDTH = 52;
const HEIGHT = 32;
const KNOB = 26;
const GAP = (HEIGHT - KNOB) / 2; // space around the knob

// An on/off switch: a white knob that slides right over a purple track when
// on, and left over a dark track when off. Drawn by hand (instead of React
// Native's Switch) so it looks the same on Android and iOS.
export function ToggleSwitch({ value, onChange, accessibilityLabel }: Props) {
  // 0 = off, 1 = on. Animated so the knob slides and the colour fades.
  const progress = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(progress, {
      toValue: value ? 1 : 0,
      damping: 16,
      stiffness: 220,
      useNativeDriver: true,
    }).start();
  }, [value, progress]);

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, WIDTH - KNOB - GAP * 2],
  });

  return (
    <Pressable
      onPress={() => onChange(!value)}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      style={styles.track}
    >
      {/* The purple "on" colour fades in over the dark "off" track. */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
        <LinearGradient
          colors={[colors.accent, '#8B3DF0']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.fill}
        />
      </Animated.View>
      <Animated.View style={[styles.knob, { transform: [{ translateX }] }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: WIDTH,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: GAP,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  fill: {
    flex: 1,
    borderRadius: HEIGHT / 2,
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: '#FFFFFF',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});
