import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { colors } from '../theme/colors';

// One soft glowing blob: a circle filled with a radial gradient that goes
// from the colour in the middle to fully transparent at the edge.
// That fade is what makes it look blurry, without needing a real blur.
function Blob({
  color,
  size,
  id,
}: {
  color: string;
  size: number;
  id: string;
}) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.55} />
          <Stop offset="0.45" stopColor={color} stopOpacity={0.22} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

// Where each blob starts (as a fraction of the screen), how far it drifts,
// and how long one trip takes. Different durations keep the blobs from
// moving in sync, so the pattern never repeats exactly.
const BLOBS = [
  { x: -0.35, y: -0.15, dx: 0.25, dy: 0.12, duration: 14000 },
  { x: 0.35, y: 0.1, dx: -0.3, dy: 0.18, duration: 18000 },
  { x: -0.25, y: 0.45, dx: 0.35, dy: -0.15, duration: 22000 },
  { x: 0.4, y: 0.7, dx: -0.25, dy: -0.2, duration: 16000 },
];

// The animated background: a few purple blobs drifting slowly behind the
// whole app. It sits behind the navigator, so every screen shows it.
export function AuroraBackground() {
  const { width, height } = useWindowDimensions();
  const blobSize = width * 1.3;

  // One animated number per blob that goes 0 → 1 → 0 forever.
  // useRef keeps the same values between renders.
  const progress = useRef(BLOBS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const animations = progress.map((value, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(value, {
            toValue: 1,
            duration: BLOBS[i].duration,
            easing: Easing.inOut(Easing.sin), // slow at the ends, smooth in the middle
            // The animation runs on the native UI thread, so it stays smooth
            // even while JavaScript is busy.
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration: BLOBS[i].duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    animations.forEach(animation => animation.start());
    // Stop the loops if this component is removed.
    return () => animations.forEach(animation => animation.stop());
  }, [progress]);

  return (
    // pointerEvents="none": the background never catches taps.
    <View style={[StyleSheet.absoluteFill, styles.base]} pointerEvents="none">
      {BLOBS.map((blob, i) => {
        // interpolate maps 0 → 1 onto a start and end position in pixels.
        const translateX = progress[i].interpolate({
          inputRange: [0, 1],
          outputRange: [blob.x * width, (blob.x + blob.dx) * width],
        });
        const translateY = progress[i].interpolate({
          inputRange: [0, 1],
          outputRange: [blob.y * height, (blob.y + blob.dy) * height],
        });
        // The blobs also grow and shrink a little ("breathing").
        const scale = progress[i].interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [1, 1.15, 0.95],
        });

        return (
          <Animated.View
            key={i}
            style={[
              styles.blob,
              { transform: [{ translateX }, { translateY }, { scale }] },
            ]}
          >
            <Blob
              id={`aurora-${i}`}
              color={colors.aurora[i % colors.aurora.length]}
              size={blobSize}
            />
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  blob: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
