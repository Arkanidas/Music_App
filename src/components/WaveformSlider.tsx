import { useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors } from '../theme/colors';
import { formatDuration } from '../utils/format';

const BAR_WIDTH = 3;
const BAR_GAP = 2.5;
const HEIGHT = 56; // the tallest bar

type Props = {
  songId: string; // each song gets its own wave shape
  duration: number; // seconds
  position: number; // seconds played
  onSeek: (seconds: number) => void;
};

// The song's progress drawn as a sound wave: bars standing on a line, the
// played part bright and the rest dim. Tap or drag anywhere on it to jump
// to that point in the song; while dragging, the times follow your finger.
//
// ⚠️ The wave's shape is made up from the song id (Navidrome doesn't send
// waveforms). It always looks the same for the same song.
export function WaveformSlider({ songId, duration, position, onSeek }: Props) {
  const [width, setWidth] = useState(0);
  // While dragging: where the finger is (0–1). null when not dragging.
  const [dragging, setDragging] = useState<number | null>(null);

  const count = Math.max(
    0,
    Math.floor((width + BAR_GAP) / (BAR_WIDTH + BAR_GAP)),
  );
  const heights = useMemo(() => waveShape(songId, count), [songId, count]);

  // Kept in refs so the PanResponder (made once) always sees the latest.
  const latest = useRef({ width, duration, onSeek });
  latest.current = { width, duration, onSeek };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Don't let a scroll view take the drag over halfway through.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e =>
        setDragging(fractionAt(e.nativeEvent.locationX)),
      onPanResponderMove: e => setDragging(fractionAt(e.nativeEvent.locationX)),
      onPanResponderRelease: e => {
        const { duration: total, onSeek: seek } = latest.current;
        seek(Math.round(fractionAt(e.nativeEvent.locationX) * total));
        setDragging(null);
      },
      onPanResponderTerminate: () => setDragging(null),
    }),
  ).current;

  function fractionAt(x: number) {
    const w = latest.current.width;
    return w > 0 ? Math.min(1, Math.max(0, x / w)) : 0;
  }

  const fraction = dragging ?? (duration > 0 ? position / duration : 0);
  const shownSeconds = Math.round(fraction * duration);
  const playedBars = Math.round(fraction * count);

  return (
    <View>
      <View
        style={styles.bars}
        onLayout={(e: LayoutChangeEvent) =>
          setWidth(e.nativeEvent.layout.width)
        }
        accessibilityRole="adjustable"
        accessibilityLabel="Song position"
        accessibilityValue={{
          min: 0,
          max: duration,
          now: shownSeconds,
          text: formatDuration(shownSeconds),
        }}
        {...pan.panHandlers}
      >
        {heights.map((h, i) => (
          <View
            key={i}
            pointerEvents="none"
            style={[
              styles.bar,
              { height: h * HEIGHT },
              i < playedBars ? styles.played : styles.unplayed,
            ]}
          />
        ))}
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{formatDuration(shownSeconds)}</Text>
        <Text style={styles.time}>
          -{formatDuration(Math.max(0, duration - shownSeconds))}
        </Text>
      </View>
    </View>
  );
}

// Heights (0.2–1) for `count` bars, the same every time for the same song:
// a slow wave for verses and choruses, plus some jitter for each beat.
function waveShape(songId: string, count: number): number[] {
  let seed = [...songId].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 233280;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const phase = random() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    const swell = 0.5 + 0.5 * Math.sin(i / 7 + phase); // the slow wave
    return Math.min(1, 0.22 + swell * 0.45 + random() * 0.33);
  });
}

const styles = StyleSheet.create({
  bars: {
    height: HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end', // bars stand on the bottom line
    gap: BAR_GAP,
    overflow: 'hidden',
  },
  bar: {
    width: BAR_WIDTH,
    borderTopLeftRadius: BAR_WIDTH / 2,
    borderTopRightRadius: BAR_WIDTH / 2,
  },
  played: {
    backgroundColor: colors.textPrimary,
  },
  unplayed: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  time: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'], // digits all the same width, so no wobble
  },
});
