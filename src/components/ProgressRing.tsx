import { StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { usePlayerStore } from '../store/playerStore';
import { colors } from '../theme/colors';

const STROKE = 2; // the line's thickness

// How far the current song is: a thin violet line that goes clockwise around
// the cover, from the top, and is a full circle when the song ends.
//
// It reads the position itself, so only the ring redraws every second and
// not the whole pill.
export function ProgressRing({ size }: { size: number }) {
  const fraction = usePlayerStore(state =>
    state.current && state.current.duration > 0
      ? Math.min(1, state.position / state.current.duration)
      : 0,
  );
  const r = (size - STROKE) / 2;
  const length = 2 * Math.PI * r; // all the way round
  const circle = {
    cx: size / 2,
    cy: size / 2,
    r,
    strokeWidth: STROKE,
    fill: 'none',
  };

  return (
    <Svg
      width={size}
      height={size}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      {/* The part of the song still to come. */}
      <Circle {...circle} stroke="rgba(255, 255, 255, 0.10)" />
      {/* One dash as long as the whole circle, pushed back by the part that
          hasn't played yet. A circle starts at the right, so it's turned a
          quarter back to start at the top. */}
      <Circle
        {...circle}
        stroke={colors.accentLight}
        strokeDasharray={[length, length]}
        strokeDashoffset={length * (1 - fraction)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}
