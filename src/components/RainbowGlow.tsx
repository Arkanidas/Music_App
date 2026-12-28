import { memo } from 'react';
import { Animated, StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Mask,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { useTurning } from '../hooks/useTurning';
import { hslToHex } from '../utils/color';

const SPREAD = 7; // how far the light reaches past the button, in pixels
const STRENGTH = 0.5; // how bright it is at the button's rim, 0–1
const TURN_MS = 6000; // one trip through all the colours
const SLICES = 180; // enough to not see steps from colour to colour

type Props = {
  size: number; // the width of the round button it goes behind
  isPlaying: boolean;
};

// A rainbow light around a round button. The colours travel around it while
// music plays and stand still when it's paused. Put it before the button, in
// a View of the button's size.
export function RainbowGlow({ size, isPlaying }: Props) {
  const rotate = useTurning(isPlaying, TURN_MS);
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.glow, { transform: [{ rotate }] }]}
      renderToHardwareTextureAndroid
    >
      <Rainbow size={size} />
    </Animated.View>
  );
}

// The drawing itself: a colour wheel, cut into a soft ring by a mask. `memo`
// makes sure it's drawn only once; after that the picture just turns.
const Rainbow = memo(({ size }: { size: number }) => {
  const r = size / 2 + SPREAD;
  const edge = size / 2 / r; // where the button ends, as a part of r
  return (
    <Svg width={r * 2} height={r * 2}>
      <Defs>
        {/* How bright the light is, from the middle (0) to the outside (1):
            nothing behind the button, brightest at its rim, then fading. */}
        <RadialGradient
          id="fade"
          gradientUnits="userSpaceOnUse"
          cx={r}
          cy={r}
          r={r}
        >
          <Stop offset={edge - 0.08} stopColor="#FFF" stopOpacity={0} />
          <Stop offset={edge} stopColor="#FFF" stopOpacity={STRENGTH} />
          <Stop
            offset={edge + (1 - edge) * 0.4}
            stopColor="#FFF"
            stopOpacity={STRENGTH * 0.4}
          />
          <Stop offset={1} stopColor="#FFF" stopOpacity={0} />
        </RadialGradient>
        <Mask id="ring">
          <Circle cx={r} cy={r} r={r} fill="url(#fade)" />
        </Mask>
      </Defs>
      <G mask="url(#ring)">
        {Array.from({ length: SLICES }, (_, i) => (
          <Path
            key={i}
            d={slice(i, r)}
            fill={hslToHex((i / SLICES) * 360, 95, 62)}
          />
        ))}
      </G>
    </Svg>
  );
});

// One slice of the wheel, like a slice of pizza. Slightly too wide, so there
// are no thin lines between the slices.
function slice(index: number, r: number): string {
  const point = (at: number) => {
    const angle = (at / SLICES) * 2 * Math.PI;
    return `${r + r * Math.cos(angle)} ${r + r * Math.sin(angle)}`;
  };
  return `M${r} ${r} L${point(index)} L${point(index + 1.3)} Z`;
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    top: -SPREAD,
    left: -SPREAD,
  },
});
