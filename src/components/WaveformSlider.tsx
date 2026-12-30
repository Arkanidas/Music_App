import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { usePlaybackClock } from '../hooks/usePlaybackClock';
import { useWave } from '../hooks/useWave';
import { colors } from '../theme/colors';
import { formatDuration } from '../utils/format';
import { waveBars } from '../utils/wave';

const BAR_WIDTH = 3;
const BAR_GAP = 2.5;
const HEIGHT = 56; // the tallest bar
const UNPLAYED = 'rgba(255, 255, 255, 0.2)';
const WAITING = 0.08; // how high the bars are until the song is measured

// How far a finger may stray outside the bars before the drag is cancelled. A
// finger never moves in a perfectly straight line. At the sides this reaches the
// edge of the screen, so you can always get to the very start and end.
const MARGIN = 24;

type Hold = {
  finger: number | string; // its number, when there are more on the screen
  left: number;
  top: number;
  at: number; // 0–1
};

type Props = {
  songId: string;
  duration: number; // seconds
  position: number; // seconds played, for the times under the bars
  onSeek: (seconds: number) => void;
  color?: string; // of the played part; white without one
  restColor?: string; // of the part that wasn't played yet
};

// The song's progress drawn as a sound wave: bars standing on a line, the
// played part in `color` and the rest dim. The coloured part flows through the bars at
// the speed of the song. Tap or drag anywhere on it to jump
// to that point in the song; while dragging, the times follow your finger.
// Leaving the timeline cancels the drag: it goes back to where the song is.
//
// The bars are measured from the music itself: a short bar is a quiet, low part
// and a tall one a strong, high part. The first time a song is played that
// takes a moment; until then the bars are flat, and then they grow.
export function WaveformSlider({
  songId,
  duration,
  position,
  onSeek,
  color = colors.textPrimary,
  restColor = UNPLAYED,
}: Props) {
  const [width, setWidth] = useState(0);
  // While dragging: where the finger is (0–1). null when not dragging.
  const [dragging, setDragging] = useState<number | null>(null);

  const count = Math.max(
    0,
    Math.floor((width + BAR_GAP) / (BAR_WIDTH + BAR_GAP)),
  );
  const wave = useWave(songId);
  const heights = useMemo(
    () =>
      wave
        ? waveBars(wave, duration, count)
        : Array.from({ length: count }, () => WAITING),
    [wave, duration, count],
  );
  const grow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    grow.setValue(0);
    if (!wave) return;
    const growing = Animated.timing(grow, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    });
    growing.start();
    return () => growing.stop();
  }, [wave, grow]);

  // Kept in refs so the PanResponder (made once) always sees the latest.
  const latest = useRef({ width, duration, onSeek });
  latest.current = { width, duration, onSeek };

  // The finger that's dragging, and where the timeline is on the screen.
  // null when there's no drag, or when it was cancelled.
  const hold = useRef<Hold | null>(null);
  const cancel = () => {
    hold.current = null;
    setDragging(null);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // A drag starts with a touch on the timeline, so a finger that was
      // cancelled can't start again by moving back in.
      onMoveShouldSetPanResponder: () => false,
      // Don't let a scroll view take the drag over halfway through.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: ({ nativeEvent: touch }) => {
        // Where the finger is on the timeline (locationX) is only right at
        // this moment: once it moves over something else, locationX is
        // measured from *that*. So remember where the timeline is, and use
        // the place on the screen (pageX) from now on.
        const left = touch.pageX - touch.locationX;
        const top = touch.pageY - touch.locationY;
        const at = fractionAt(touch.locationX);
        hold.current = { finger: touch.identifier, left, top, at };
        setDragging(at);
      },
      onPanResponderMove: ({ nativeEvent }) => {
        const held = hold.current;
        // Only the finger that started it counts, not a second one.
        const touch = nativeEvent.touches.find(
          ({ identifier }) => identifier === held?.finger,
        );
        if (!held || !touch) return;
        const x = touch.pageX - held.left;
        const y = touch.pageY - held.top;
        const isInside =
          x >= -MARGIN &&
          x <= latest.current.width + MARGIN &&
          y >= -MARGIN &&
          y <= HEIGHT + MARGIN;
        if (!isInside) return cancel();
        held.at = fractionAt(x);
        setDragging(held.at);
      },
      onPanResponderRelease: () => {
        // The last place that was shown, so it never jumps when you let go.
        const at = hold.current?.at;
        if (at !== undefined) {
          latest.current.onSeek(at * latest.current.duration);
        }
        cancel();
      },
      onPanResponderTerminate: cancel,
    }),
  ).current;

  // Another song started during the drag: that place was for the old one.
  useEffect(() => cancel, [songId]);

  function fractionAt(x: number) {
    const w = latest.current.width;
    return w > 0 ? Math.min(1, Math.max(0, x / w)) : 0;
  }

  // The time in words: whole seconds, like the player counts them.
  const shownSeconds = Math.floor(
    dragging === null ? position : dragging * duration + 0.001,
  );

  // Runs smoothly with the music. The window starts one width to the left
  // and is in its place at the end of the song.
  const clock = usePlaybackClock();
  const [windowX, barsX] = useMemo(
    () =>
      [-width, width].map(from =>
        clock.interpolate({
          inputRange: [0, Math.max(1, duration)],
          outputRange: [from, 0],
          extrapolate: 'clamp',
        }),
      ),
    [clock, width, duration],
  );

  return (
    <View>
      <View
        style={styles.timeline}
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
        <Bars heights={heights} grow={grow} color={restColor} />
        {/* The played part: the same bars in colour, seen through a window
            that slides to the right with the music. The bars in it slide
            the other way just as fast, so they stay where they are. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.window,
            { width, transform: [{ translateX: windowX }] },
            dragging !== null && styles.hidden,
          ]}
        >
          <Animated.View style={{ width, transform: [{ translateX: barsX }] }}>
            <Bars heights={heights} grow={grow} color={color} />
          </Animated.View>
        </Animated.View>
        {/* During a drag: the same, up to your finger. */}
        {dragging !== null && (
          <View
            pointerEvents="none"
            style={[styles.window, { width: dragging * width }]}
          >
            <View style={{ width }}>
              <Bars heights={heights} grow={grow} color={color} />
            </View>
          </View>
        )}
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

// One row of bars. `memo`: only drawn again when the bars themselves change,
// not for every move of your finger.
const Bars = memo(function BarRow({
  heights,
  grow,
  color,
}: {
  heights: number[]; // 0–1
  grow: Animated.Value; // 0 = still flat, 1 = at their full height
  color: string;
}) {
  return (
    <View pointerEvents="none" style={styles.bars}>
      {heights.map((h, i) => (
        <Animated.View
          key={i}
          style={[
            styles.bar,
            {
              backgroundColor: color,
              height: h * HEIGHT,
              transform: [
                {
                  scaleY: grow.interpolate({
                    inputRange: [0, 1],
                    outputRange: [WAITING / h, 1],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  timeline: {
    height: HEIGHT,
    overflow: 'hidden',
  },
  window: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  hidden: {
    opacity: 0,
  },
  bars: {
    height: HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end', // bars stand on the bottom line
    gap: BAR_GAP,
  },
  bar: {
    width: BAR_WIDTH,
    borderTopLeftRadius: BAR_WIDTH / 2,
    borderTopRightRadius: BAR_WIDTH / 2,
    transformOrigin: 'bottom', // grows upwards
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
