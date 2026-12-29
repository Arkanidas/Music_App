import { memo, useMemo } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Mask,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useFlow } from '../hooks/useFlow';
import { between, PATH, spread, wave } from './motion';

// ─── The spotlights ────────────────────────────────────────────────────────

type Spotlight = {
  x: number; // where the lamp hangs, 0–1 across the screen
  color: string; // the light turns from white into this on its way down
  seconds: number; // for all its moves; then it starts over
  // The directions it points in, one after the other, in degrees. 0 is straight
  // down, more than 0 is to the left.
  aims: number[];
};

const SPOTLIGHTS: Spotlight[] = [
  { x: 0.13, color: '#E0504A', seconds: 23, aims: [3, -24, -9, -30, 7] },
  { x: 0.49, color: '#8B7BE8', seconds: 19, aims: [13, -15, 21, -4] },
  { x: 0.85, color: '#E8683F', seconds: 27, aims: [16, 34, 5, 25, -5] },
];

const MOVING = 0.75; // the part of the time a lamp turns; the rest it holds still
const ABOVE = 60; // how far the lamps hang above the screen, in pixels
const TOP = 0.05; // how wide the light is at the lamp, 0–1 of the screen
const BOTTOM = 0.42; // and at the end
const BRIGHT = 0.4; // how strong the light is, 0–1
const LAYERS = Array.from({ length: 14 }, (_, i) => 1 - i * 0.035);

// ─── The crowd ─────────────────────────────────────────────────────────────

const PEOPLE = 34; // how many of them hold up a light
const SWAY = 6; // seconds for one time left and right

type Person = {
  x: number; // 0–1 across the screen
  y: number; // 0–1 from the top
  size: number; // of the light, in pixels
  opacity: number;
  flicker: number; // when it's at its dimmest, 0–1
};

const CROWD: Person[] = Array.from({ length: PEOPLE }, (_, n) => {
  const i = n + 1;
  // Fewer at the back (higher up), and those are smaller and dimmer.
  const near = Math.sqrt(spread(i, 0.7549));
  // A step to the side, or they'd stand in neat rows.
  const step = 0.08 * wave(i * i * 0.37);
  return {
    x: spread(i + step * 4, 0.5698),
    y: between([0.3, 0.98], near) + step * 0.35,
    size: between([2.5, 6], near * 0.6 + spread(i, 0.4142) * 0.4),
    opacity: between([0.35, 0.95], near * 0.5 + spread(i, 0.618) * 0.5),
    flicker: spread(i, 0.7321),
  };
});

// Rock and metal: a dark concert. Spotlights swing over the stage, stop for a
// moment and swing on, and the crowd slowly waves its lights. Everything
// stands still while the music is paused.
export function RockBackground({ isPlaying }: { isPlaying: boolean }) {
  const time = useFlow(isPlaying);
  const sway = useMemo(
    () => Animated.modulo(Animated.divide(time, SWAY), 1),
    [time],
  );
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Turns the page's purple into a dark hall. */}
      <View style={[StyleSheet.absoluteFill, styles.dark]} />
      {SPOTLIGHTS.map((spotlight, i) => (
        <Beam key={i} spotlight={spotlight} time={time} />
      ))}
      {CROWD.map((person, i) => (
        <CrowdLight key={i} person={person} sway={sway} />
      ))}
    </View>
  );
}

// The angle of a lamp at a moment (0–1) of its round: it turns to the next aim,
// starting and stopping softly, and waits there before it goes on.
function aimAt(aims: number[], at: number): number {
  const step = at * aims.length;
  const i = Math.floor(step);
  const t = Math.min(1, (step - i) / MOVING);
  const soft = t * t * (3 - 2 * t);
  return between([aims[i % aims.length], aims[(i + 1) % aims.length]], soft);
}

const Beam = memo(function BeamView({
  spotlight,
  time,
}: {
  spotlight: Spotlight;
  time: Animated.Value;
}) {
  const { width, height } = useWindowDimensions();
  const { x, color, seconds, aims } = spotlight;
  const w = width * BOTTOM;
  const h = height * 0.85 + ABOVE;

  const rotate = useMemo(
    () =>
      Animated.modulo(Animated.divide(time, seconds), 1).interpolate({
        inputRange: PATH,
        outputRange: PATH.map(at => `${aimAt(aims, at)}deg`),
      }),
    [time, seconds, aims],
  );

  // The shape of the light, `part` as wide as the whole.
  const shape = (part: number) => {
    const top = (width * TOP * part) / 2;
    const bottom = (w * part) / 2;
    const middle = w / 2;
    return [
      `${middle - top},0`,
      `${middle + top},0`,
      `${middle + bottom},${h}`,
      `${middle - bottom},${h}`,
    ].join(' ');
  };

  return (
    <Animated.View
      style={[
        styles.beam,
        { left: x * width - w / 2, width: w, height: h },
        { transform: [{ rotate }] },
      ]}
      renderToHardwareTextureAndroid
    >
      <Svg width={w} height={h}>
        <Defs>
          {/* White at the lamp, then its colour, then lost in the dark. */}
          <LinearGradient id="light" x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor="#FFFFFF" stopOpacity={BRIGHT} />
            <Stop
              offset={0.25}
              stopColor="#F3DEDE"
              stopOpacity={BRIGHT * 0.8}
            />
            <Stop offset={0.55} stopColor={color} stopOpacity={BRIGHT * 0.45} />
            <Stop offset={1} stopColor={color} stopOpacity={0} />
          </LinearGradient>
          {/* Where the light may show (white) and where not (black). Shapes on
              top of each other, each a bit narrower, make soft sides. */}
          <Mask id="soft">
            <Rect width={w} height={h} fill="#000" />
            {LAYERS.map(part => (
              <Polygon
                key={part}
                points={shape(part)}
                fill="#FFF"
                fillOpacity={0.25}
              />
            ))}
          </Mask>
        </Defs>
        <Polygon points={shape(1)} fill="url(#light)" mask="url(#soft)" />
      </Svg>
    </Animated.View>
  );
});

const GLOW = 5; // how much wider the glow is than the light itself

const CrowdLight = memo(function CrowdLightView({
  person,
  sway,
}: {
  person: Person;
  sway: Animated.AnimatedModulo;
}) {
  const { width, height } = useWindowDimensions();
  const { x, y, size, opacity, flicker } = person;
  const box = size * GLOW;

  const moves = useMemo(() => {
    // Everybody waves together, but it reaches one side of the hall a bit
    // later than the other. Close by (bigger) the arms move further.
    const reach = size * 3;
    const turn = (at: number) => at - x * 0.3 + flicker * 0.08;
    const follow = (path: (at: number) => number) =>
      sway.interpolate({ inputRange: PATH, outputRange: PATH.map(path) });
    return {
      opacity: follow(
        at => opacity * (0.8 + 0.2 * wave(at * 2 + flicker)), // flickers softly
      ),
      transform: [
        { translateX: follow(at => reach * wave(turn(at))) },
        // An arm goes round in an arc: lower at both ends.
        { translateY: follow(at => reach * 0.3 * wave(turn(at)) ** 2) },
      ],
    };
  }, [sway, x, size, opacity, flicker]);

  return (
    <Animated.View
      style={[
        styles.light,
        { left: x * width - box / 2, top: y * height - box / 2 },
        moves,
      ]}
      renderToHardwareTextureAndroid
    >
      <Svg width={box} height={box} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
            <Stop offset={0} stopColor="#F59E42" stopOpacity={0.55} />
            <Stop offset={0.4} stopColor="#F08A2C" stopOpacity={0.18} />
            <Stop offset={1} stopColor="#F08A2C" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill="url(#glow)" />
        <Circle cx={50} cy={50} r={50 / GLOW} fill="#F7B467" />
      </Svg>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  dark: {
    backgroundColor: '#070405',
  },
  beam: {
    position: 'absolute',
    top: -ABOVE,
    transformOrigin: 'top', // turns around the lamp
  },
  light: {
    position: 'absolute',
  },
});
