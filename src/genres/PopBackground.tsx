import { memo, useMemo } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useFlow } from '../hooks/useFlow';
import { between, PATH, spread, wave } from './motion';

const PINK = '#F472B6';
const LIGHT = 0.42; // how strongly the background lights up, 0–1
const BREATH = 7; // seconds for the light to grow dimmer and brighter again

// The three sorts of bubbles, from far away to close by.
const SORTS = [
  { count: 12, size: [5, 11], seconds: [20, 30], sway: 9, opacity: 0.5 },
  { count: 9, size: [16, 32], seconds: [16, 23], sway: 18, opacity: 0.6 },
  { count: 5, size: [44, 70], seconds: [13, 18], sway: 26, opacity: 0.5 },
];

type Bubble = {
  size: number; // in pixels
  seconds: number; // for the way from the bottom to the top
  sway: number; // how far it moves left and right, in pixels
  opacity: number;
  lane: number; // where it is across the screen, 0–1
  start: number; // how far up it already is at the beginning, 0–1
  turn: number; // so they don't all sway the same way at once, 0–1
};

const BUBBLES: Bubble[] = SORTS.flatMap((sort, s) =>
  Array.from({ length: sort.count }, (_, n) => {
    const i = n + 1 + s * 17;
    return {
      size: between(sort.size, spread(i, 0.7549)),
      seconds: between(sort.seconds, spread(i, 0.5698)),
      sway: sort.sway,
      opacity: sort.opacity,
      lane: spread(i, 0.618),
      start: spread(i, 0.4142),
      turn: spread(i, 0.7321),
    };
  }),
);

// Pop: a glass of pink soda. Bubbles rise slowly, swaying left and right, in
// front of a soft pink light. They stand still while the music is paused.
export function PopBackground({ isPlaying }: { isPlaying: boolean }) {
  const time = useFlow(isPlaying);
  const light = useMemo(
    () =>
      Animated.modulo(time, BREATH).interpolate({
        inputRange: [0, BREATH / 2, BREATH],
        outputRange: [1, 0.7, 1],
      }),
    [time],
  );
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: light }]}>
        <PinkLight />
      </Animated.View>
      {BUBBLES.map((bubble, i) => (
        <RisingBubble key={i} bubble={bubble} time={time} />
      ))}
    </View>
  );
}

// The light: brightest behind the song's title, gone at the edges.
const PinkLight = memo(function PinkLightView() {
  const { width, height } = useWindowDimensions();
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient
          id="light"
          gradientUnits="userSpaceOnUse"
          cx={width / 2}
          cy={height * 0.53}
          rx={width * 0.85}
          ry={height * 0.42}
        >
          <Stop offset={0} stopColor={PINK} stopOpacity={LIGHT} />
          <Stop offset={0.35} stopColor={PINK} stopOpacity={LIGHT * 0.55} />
          <Stop offset={0.7} stopColor={PINK} stopOpacity={LIGHT * 0.15} />
          <Stop offset={1} stopColor={PINK} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#light)" />
    </Svg>
  );
});

const RisingBubble = memo(function RisingBubbleView({
  bubble,
  time,
}: {
  bubble: Bubble;
  time: Animated.Value;
}) {
  const { width, height } = useWindowDimensions();
  const { size, seconds, sway, lane, start, turn, opacity } = bubble;

  const transform = useMemo(() => {
    // How far up it is: 0 = just under the screen, 1 = just above it. After
    // that it begins again at the bottom.
    const way = Animated.modulo(
      time.interpolate({
        inputRange: [0, seconds],
        outputRange: [start, start + 1],
      }),
      1,
    );
    // Two waves on top of each other, a slow wide one and a quicker small
    // one, so it wobbles up like a real bubble.
    const slow = seconds / 7;
    const quick = seconds / 3.1;
    return [
      {
        translateX: way.interpolate({
          inputRange: PATH,
          outputRange: PATH.map(
            at =>
              lane * width -
              size / 2 +
              sway * wave(slow * at + turn) +
              sway * 0.3 * wave(quick * at + turn * 2),
          ),
        }),
      },
      {
        translateY: way.interpolate({
          inputRange: [0, 1],
          outputRange: [height, -size],
        }),
      },
      // Bubbles grow a little on their way up.
      {
        scale: way.interpolate({
          inputRange: [0, 1],
          outputRange: [0.75, 1],
        }),
      },
    ];
  }, [time, width, height, size, seconds, sway, lane, start, turn]);

  return (
    <Animated.View
      style={[styles.bubble, { opacity, transform }]}
      renderToHardwareTextureAndroid
    >
      <BubbleDrawing size={size} />
    </Animated.View>
  );
});

// One bubble: see-through in the middle, a brighter edge, and light falling
// on it from the top left.
const BubbleDrawing = memo(function BubbleDrawingView({
  size,
}: {
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="body" cx="50%" cy="50%" r="50%">
          <Stop offset={0} stopColor={PINK} stopOpacity={0.12} />
          <Stop offset={0.7} stopColor="#D887DD" stopOpacity={0.22} />
          <Stop offset={0.95} stopColor="#F0B6E4" stopOpacity={0.5} />
          <Stop offset={1} stopColor="#F9D5EF" stopOpacity={0.6} />
        </RadialGradient>
        <RadialGradient id="shine" cx="30%" cy="27%" r="55%">
          <Stop offset={0} stopColor="#FFFFFF" stopOpacity={0.75} />
          <Stop offset={0.3} stopColor="#FBC4E2" stopOpacity={0.4} />
          <Stop offset={1} stopColor={PINK} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={50} r={49} fill="url(#body)" />
      <Circle cx={50} cy={50} r={49} fill="url(#shine)" />
      {size > 14 && (
        <Ellipse
          cx={30}
          cy={25}
          rx={9}
          ry={5}
          fill="#FFFFFF"
          fillOpacity={0.7}
          transform="rotate(-40 30 25)"
        />
      )}
    </Svg>
  );
});

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
