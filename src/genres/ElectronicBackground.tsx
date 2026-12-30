import { memo, useMemo } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useFlow } from '../hooks/useFlow';
import { between, PATH, wave } from './motion';

// ─── The lasers ────────────────────────────────────────────────────────────

const LASERS = 11; // how many lines
const SOURCE = 0.8; // where they come from, 0–1 from the top: the play button
const OPEN = 52; // how far the outer lines lean to the side, in degrees
const SWEEP = 22; // how much further down and up they swing
const SWING = 5; // how far the whole fan turns left and right, in degrees
const SHOW = 24; // seconds until all the moves begin again
const LINE = 1.4; // how thick a line is, in pixels
const GLOW = 22; // and the light around it
const BRIGHT = 0.75; // how strong the lines are, 0–1
const BEHIND = 0.2; // how much of that is left behind the title and timeline

// From -1 (the line on the far left) through 0 (straight up) to 1.
const FAN = Array.from(
  { length: LASERS },
  (_, i) => (i / (LASERS - 1)) * 2 - 1,
);

// The glow: shapes on top of each other, each a bit narrower.
const LAYERS = [1, 0.78, 0.58, 0.4, 0.24, 0.13];

// ─── The light in the background ───────────────────────────────────────────

const WAVE = 6; // seconds from bright to dark to bright again
const DARKEST = 0.12; // how much of the light is left when it's dark, 0–1

type Light = {
  y: number; // its middle, 0–1 from the top
  size: number; // how tall it is, 0–1 of the screen
  strength: number; // 0–1
  color: string;
  delay: number; // how much later than the first it lights up, 0–1 of a wave
};

// They light up one after the other, so the light rolls up from the stage.
const LIGHTS: Light[] = [
  { y: 0.76, size: 0.34, strength: 0.4, color: '#0EA5E9', delay: 0 },
  { y: 0.44, size: 0.42, strength: 0.46, color: '#1D6FE0', delay: 0.16 },
  { y: 0.08, size: 0.36, strength: 0.42, color: '#2563EB', delay: 0.32 },
];

// Electronic: a laser show at a festival. Thin blue lines fan out from the
// play button and swing down and up again, while waves of blue light roll
// over the dark behind them. Everything stands still while the music is
// paused.
export function ElectronicBackground({ isPlaying }: { isPlaying: boolean }) {
  const time = useFlow(isPlaying);
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, styles.night]} />
      {LIGHTS.map((light, i) => (
        <RollingLight key={i} light={light} time={time} />
      ))}
      {FAN.map(place => (
        <Laser key={place} place={place} time={time} />
      ))}
    </View>
  );
}

const RollingLight = memo(function RollingLightView({
  light,
  time,
}: {
  light: Light;
  time: Animated.Value;
}) {
  const { width, height } = useWindowDimensions();
  const { y, size, strength, color, delay } = light;
  const h = size * 2 * height;

  const opacity = useMemo(
    () =>
      Animated.modulo(Animated.divide(time, WAVE), 1).interpolate({
        inputRange: PATH,
        outputRange: PATH.map(at => {
          const lit = 0.5 + 0.5 * wave(at - delay + 0.1);
          // Squared: it stays dark a little longer, then swells.
          return between([DARKEST, 1], lit * lit);
        }),
      }),
    [time, delay],
  );

  return (
    <Animated.View
      style={[
        styles.light,
        { top: y * height - h / 2, width, height: h, opacity },
      ]}
      renderToHardwareTextureAndroid
    >
      <Svg width={width} height={h}>
        <Defs>
          <RadialGradient
            id="light"
            gradientUnits="userSpaceOnUse"
            cx={width / 2}
            cy={h / 2}
            rx={width * 0.95}
            ry={h / 2}
          >
            <Stop offset={0} stopColor={color} stopOpacity={strength} />
            <Stop offset={0.3} stopColor={color} stopOpacity={strength * 0.7} />
            <Stop
              offset={0.65}
              stopColor={color}
              stopOpacity={strength * 0.22}
            />
            <Stop offset={1} stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={h} fill="url(#light)" />
      </Svg>
    </Animated.View>
  );
});

const Laser = memo(function LaserView({
  place,
  time,
}: {
  place: number;
  time: Animated.Value;
}) {
  const { width, height } = useWindowDimensions();
  // Long enough to leave the screen in every direction.
  const length = Math.hypot(width / 2, height * SOURCE) + 20;

  const moves = useMemo(() => {
    const show = Animated.modulo(Animated.divide(time, SHOW), 1);
    const follow = (path: (at: number) => number) => PATH.map(path);
    const outer = Math.abs(place);
    return {
      opacity: show.interpolate({
        inputRange: PATH,
        // Each line gets a bit weaker and stronger, in turn.
        outputRange: follow(at => 0.7 + 0.3 * wave(at * 4 + place * 0.8)),
      }),
      transform: [
        {
          rotate: show.interpolate({
            inputRange: PATH,
            outputRange: follow(at => {
              // Down and up three times per show. The outer lines follow a
              // moment later, so the move runs through the fan.
              const lean = OPEN + SWEEP * wave(at * 3 - outer * 0.14);
              return place * lean + SWING * wave(at * 2);
            }).map(angle => `${angle}deg`),
          }),
        },
      ],
    };
  }, [time, place]);

  return (
    <Animated.View
      style={[
        styles.laser,
        {
          left: width / 2 - GLOW / 2,
          top: height * SOURCE - length,
          width: GLOW,
          height: length,
        },
        moves,
      ]}
      renderToHardwareTextureAndroid
    >
      <LaserDrawing length={length} />
    </Animated.View>
  );
});

// One line, straight up: a thin bright core in a soft blue glow. It is
// faint behind the title, the timeline and the lyrics, so those stay easy to
// read, and shines around and above the cover.
const LaserDrawing = memo(function LaserDrawingView({
  length,
}: {
  length: number;
}) {
  const fade = (id: string, color: string, strength: number) => (
    <LinearGradient
      id={id}
      gradientUnits="userSpaceOnUse"
      x1={0}
      y1={0}
      x2={0}
      y2={length}
    >
      <Stop offset={0} stopColor={color} stopOpacity={strength * 0.2} />
      <Stop offset={0.3} stopColor={color} stopOpacity={strength * 0.75} />
      <Stop offset={0.5} stopColor={color} stopOpacity={strength} />
      <Stop offset={0.65} stopColor={color} stopOpacity={strength * BEHIND} />
      <Stop offset={1} stopColor={color} stopOpacity={strength * BEHIND} />
    </LinearGradient>
  );
  return (
    <Svg width={GLOW} height={length}>
      <Defs>
        {fade('core', '#8BE4FF', BRIGHT)}
        {fade('glow', '#22A8F0', BRIGHT * 0.09)}
      </Defs>
      {LAYERS.map(part => (
        <Rect
          key={part}
          x={(GLOW * (1 - part)) / 2}
          width={GLOW * part}
          height={length}
          fill="url(#glow)"
        />
      ))}
      <Rect
        x={(GLOW - LINE) / 2}
        width={LINE}
        height={length}
        fill="url(#core)"
      />
    </Svg>
  );
});

const styles = StyleSheet.create({
  night: {
    backgroundColor: '#01030D',
  },
  light: {
    position: 'absolute',
    left: 0,
  },
  laser: {
    position: 'absolute',
    transformOrigin: 'bottom', // turns around the play button
  },
});
