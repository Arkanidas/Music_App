import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { colors } from '../theme/colors';

// ─── Timing, based on a real turntable ──────────────────────────────────────
// A 12" LP turns at 33⅓ revolutions per minute: 60 / 33.333 = 1.8 s per turn.
const SECONDS_PER_TURN = 60 / 33.333;
const TURN_MS = SECONDS_PER_TURN * 1000;
// Starting and stopping aren't instant: the platter speeds up and slows down.
// With an ease-in (or ease-out) curve, the speed at the fast end is twice the
// average speed. So to reach exactly 33⅓ rpm, half a turn must take 1.8 s.
const SPIN_UP_TURNS = 0.5;
const SPIN_UP_MS = TURN_MS; // = 0.5 turn × 2 / (1 turn per 1.8 s)
const SPIN_DOWN_TURNS = 0.35;
const SPIN_DOWN_MS = SPIN_DOWN_TURNS * 2 * TURN_MS;
// The tonearm swings slowly, like a real cueing lever lowering it.
const ARM_MS = 900;
const ARM_DELAY_MS = 350; // on play, the record starts turning before the needle drops

// ─── Geometry, as fractions of the record's size ────────────────────────────
const LABEL_R = 0.2; // the coloured paper label in the middle
const GROOVES_START_R = 0.235; // the grooves run from here…
const GROOVES_END_R = 0.485; // …to here, close to the edge
// Tonearm: it turns around a pivot outside the record (top right).
const PIVOT = { x: 0.9, y: 0.06 };
const NEEDLE = { x: 0.74, y: 0.66 }; // where the needle touches the record while playing
const ARM_REST_DEG = -28; // swung out to the right, off the record

// A fixed "random" number for each groove (0–1). Math.random() would give
// different grooves on every render; this always gives the same pattern.
function pseudoRandom(i: number) {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

// ─── The record ────────────────────────────────────────────────────────────
// memo: the drawing never changes, so React doesn't redraw it when the
// parent re-renders. Only the View around it rotates.
const Record = memo(function RecordDrawing({ size }: { size: number }) {
  const c = size / 2; // centre
  const grooves = [];
  // Fine, tightly packed grooves: 0.9 px apart and only 0.35 px wide.
  // That's around 140 rings on a 280 px record.
  const step = 0.9;
  let i = 0;
  for (let r = GROOVES_START_R * size; r < GROOVES_END_R * size; r += step) {
    // Each groove gets a slightly different brightness, so they read as
    // separate lines instead of one flat grey surface.
    const opacity = 0.07 + pseudoRandom(i) * 0.1;
    grooves.push(
      <Circle
        key={i}
        cx={c}
        cy={c}
        r={r}
        stroke="#FFFFFF"
        strokeOpacity={opacity}
        strokeWidth={0.35}
        fill="none"
      />,
    );
    i++;
  }

  // The smooth gaps between songs on a real record: thin and dark, so they
  // only just stand out from the grooves.
  const trackGaps = [0.31, 0.37, 0.43].map(fraction => (
    <Circle
      key={fraction}
      cx={c}
      cy={c}
      r={fraction * size}
      stroke="#000000"
      strokeOpacity={0.4}
      strokeWidth={1.2}
      fill="none"
    />
  ));

  return (
    <Svg width={size} height={size}>
      <Defs>
        {/* Label: purple with a pink corner, so you can see it turn. */}
        <LinearGradient id="label" x1="0.15" y1="0.1" x2="0.9" y2="0.95">
          <Stop offset="0" stopColor={colors.accentPink} />
          <Stop offset="0.45" stopColor={colors.accent} />
          <Stop offset="1" stopColor={colors.accentDeep} />
        </LinearGradient>
      </Defs>

      {/* Vinyl: one flat near-black colour. A gradient here would turn with
          the record and look like light moving over it. */}
      <Circle cx={c} cy={c} r={size / 2} fill="#141118" />
      {grooves}
      {trackGaps}
      {/* A thin light rim around the edge. */}
      <Circle
        cx={c}
        cy={c}
        r={size / 2 - 0.5}
        stroke="#FFFFFF"
        strokeOpacity={0.12}
        strokeWidth={1}
        fill="none"
      />

      {/* The label, with a ring and small printed text. */}
      <Circle cx={c} cy={c} r={LABEL_R * size} fill="url(#label)" />
      <Circle
        cx={c}
        cy={c}
        r={LABEL_R * size - 3}
        stroke="#FFFFFF"
        strokeOpacity={0.18}
        strokeWidth={1}
        fill="none"
      />
      <SvgText
        x={c}
        y={c - LABEL_R * size * 0.45}
        fill="#FFFFFF"
        fillOpacity={0.75}
        fontSize={size * 0.032}
        fontWeight="700"
        letterSpacing={1.5}
        textAnchor="middle"
      >
        MUSIKAPP
      </SvgText>
      <SvgText
        x={c}
        y={c + LABEL_R * size * 0.6}
        fill="#FFFFFF"
        fillOpacity={0.6}
        fontSize={size * 0.028}
        textAnchor="middle"
      >
        33⅓ RPM
      </SvgText>
      {/* The spindle hole. */}
      <Circle cx={c} cy={c} r={size * 0.018} fill={colors.background} />
    </Svg>
  );
});

// The tonearm, drawn in its "playing" position. The View around it rotates
// it around the pivot to swing it on and off the record.
const Tonearm = memo(function TonearmDrawing({ size }: { size: number }) {
  const px = PIVOT.x * size;
  const py = PIVOT.y * size;
  const nx = NEEDLE.x * size;
  const ny = NEEDLE.y * size;
  // The angle of the arm, so the headshell at the end lines up with it.
  const armAngle = (Math.atan2(nx - px, ny - py) * -180) / Math.PI;
  const headW = size * 0.07;
  const headH = size * 0.1;

  return (
    <Svg width={size} height={size}>
      <Defs>
        <LinearGradient id="arm" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F3E8FF" />
          <Stop offset="1" stopColor={colors.accentLight} />
        </LinearGradient>
        <RadialGradient id="knob" cx="35%" cy="35%" r="65%">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor={colors.accent} />
        </RadialGradient>
      </Defs>
      <Line
        x1={px}
        y1={py}
        x2={nx}
        y2={ny}
        stroke="url(#arm)"
        strokeWidth={size * 0.024}
        strokeLinecap="round"
      />
      {/* The headshell (holds the needle), turned to follow the arm. */}
      <G rotation={armAngle} origin={`${nx}, ${ny}`}>
        <Rect
          x={nx - headW / 2}
          y={ny - headH / 2}
          width={headW}
          height={headH}
          rx={headW * 0.3}
          fill={colors.accentLight}
        />
      </G>
      {/* The pivot knob. */}
      <Circle cx={px} cy={py} r={size * 0.05} fill="url(#knob)" />
    </Svg>
  );
});

// ─── The whole turntable ────────────────────────────────────────────────────
type Props = {
  size: number; // diameter of the record in pixels
  isPlaying: boolean;
  onPress?: () => void; // tapping the record (play/pause)
};

export function Turntable({ size, isPlaying, onPress }: Props) {
  // How far the record has turned, counted in whole turns (0.5 = half a turn).
  // It only ever grows, so the record never jumps back.
  const turns = useRef(new Animated.Value(0)).current;
  // 0 = tonearm resting off the record, 1 = needle on the record.
  const arm = useRef(new Animated.Value(isPlaying ? 1 : 0)).current;

  useEffect(() => {
    // Set when this effect is replaced (play/pause pressed again), so an old
    // animation that finishes later doesn't start a new loop.
    let cancelled = false;

    // One full turn at constant speed, then the next, forever.
    const loop = (from: number) => {
      Animated.timing(turns, {
        toValue: from + 1,
        duration: TURN_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && !cancelled) {
          loop(from + 1);
        }
      });
    };

    // stopAnimation stops whatever is running and tells us where it stopped,
    // so the next animation continues from exactly that angle.
    turns.stopAnimation(current => {
      if (cancelled) return;
      if (isPlaying) {
        // Speed up (ease-in), then keep turning.
        Animated.timing(turns, {
          toValue: current + SPIN_UP_TURNS,
          duration: SPIN_UP_MS,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished && !cancelled) {
            loop(current + SPIN_UP_TURNS);
          }
        });
      } else {
        // Coast to a stop (ease-out).
        Animated.timing(turns, {
          toValue: current + SPIN_DOWN_TURNS,
          duration: SPIN_DOWN_MS,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }).start();
      }
    });

    // Swing the arm: in (after the record starts) when playing,
    // out (straight away) when paused.
    Animated.timing(arm, {
      toValue: isPlaying ? 1 : 0,
      duration: ARM_MS,
      delay: isPlaying ? ARM_DELAY_MS : 0,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start();

    return () => {
      cancelled = true;
    };
  }, [isPlaying, turns, arm]);

  // Turns → degrees. Values above 1 keep going (2 turns = 720°).
  const rotate = turns.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const armRotate = arm.interpolate({
    inputRange: [0, 1],
    outputRange: [`${ARM_REST_DEG}deg`, '0deg'],
  });

  return (
    <View style={{ width: size, height: size }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
      >
        {/* Only this View turns. The drawing inside stays the same, so the
            phone just rotates the finished picture, which is very cheap. */}
        <Animated.View
          style={{ transform: [{ rotate }] }}
          renderToHardwareTextureAndroid
        >
          <Record size={size} />
        </Animated.View>
      </Pressable>

      {/* The tonearm turns around its pivot point. transformOrigin moves the
          centre of rotation from the middle of the View to the pivot. */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            transformOrigin: [PIVOT.x * size, PIVOT.y * size, 0],
            transform: [{ rotate: armRotate }],
          },
        ]}
      >
        <Tonearm size={size} />
      </Animated.View>
    </View>
  );
}
