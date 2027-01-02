import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { colors } from '../theme/colors';
import { CoverImage } from './CoverImage';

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
const LABEL_R = 0.22; // the label in the middle: the album cover
const EDGE = 1; // px kept free around the disc, so its edge isn't cut off flat
const HOLE_R = 0.02; // the spindle hole through the label
const GROOVES_START_R = 0.245; // the grooves run from here…
const GROOVES_END_R = 0.485; // …to here, close to the edge
// Tonearm: it turns around a pivot to the right of the record. From there the
// tube runs down, bends towards the record and ends in the headshell. The
// counterweight sticks out on the other side. All in the "playing" position.
const PIVOT = { x: 1.1, y: 0.23 };
const WEIGHT = { x: 1.19, y: 0.085 };
const BEND = { x: 0.96, y: 0.49 };
const HEAD = { x: 0.76, y: 0.67 }; // the middle of the headshell
const ARM_WIDTH = 1.3; // the arm's drawing is wider than the record
const ARM_REST_DEG = -31; // swung out to the right, off the record

// The colours of the tonearm: dark brown wood on a metal tube. The lamp is at
// the top left, so the wood goes from a lighter to a darker brown.
const WOOD_LIGHT = '#8A5A36';
const WOOD_DARK = '#4F301C';
const WOOD_EDGE = '#C79D72'; // the thin light line around each wooden part
const METAL_EDGE = '#BDB3A6'; // both sides of the tube; its middle is white

// A fixed "random" number for each groove (0–1). Math.random() would give
// different grooves on every render; this always gives the same pattern.
function pseudoRandom(i: number) {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

// ─── Marks in the vinyl ─────────────────────────────────────────────────────
// Perfect circles look the same at every angle, so you couldn't see them turn.
// A real pressing isn't that even: some pieces of groove catch more light than
// others. These are short, soft arcs in random places; they turn with the
// record and pass under the still light, which is what shows it spinning.
const MARKS = 90;

function vinylMarks(size: number) {
  return Array.from({ length: MARKS }, (_, i) => {
    const between = (n: number, from: number, to: number) =>
      from + pseudoRandom(i * 7 + n + 500) * (to - from);
    const r = between(0, GROOVES_START_R, GROOVES_END_R - 0.01) * size;
    const middle = between(1, 0, Math.PI * 2);
    const half = between(2, 0.15, 0.6); // half its length, in radians
    const at = (angle: number) =>
      `${size / 2 + Math.cos(angle) * r} ${size / 2 + Math.sin(angle) * r}`;
    // Two out of three are lighter than the vinyl, the rest darker.
    const dark = i % 3 === 0;
    const opacity = dark ? between(3, 0.25, 0.5) : between(3, 0.08, 0.2);
    // Three arcs on top of each other, each shorter than the last, so the
    // mark fades out towards its ends instead of looking like a scratch.
    return [1, 0.7, 0.4].map(part => (
      <Path
        key={`mark-${i}-${part}`}
        d={`M ${at(middle - half * part)} A ${r} ${r} 0 0 1 ${at(
          middle + half * part,
        )}`}
        stroke={dark ? '#000000' : '#FFFFFF'}
        strokeOpacity={opacity / 3}
        strokeWidth={between(4, 0.7, 1.6)}
        fill="none"
      />
    ));
  });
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
      {/* Vinyl: one flat near-black colour. The light is drawn separately,
          in Shine below. */}
      <Circle cx={c} cy={c} r={size / 2 - EDGE} fill="#141118" />
      {grooves}
      {trackGaps}
      {vinylMarks(size)}
      {/* A thin light rim around the edge. */}
      <Circle
        cx={c}
        cy={c}
        r={size / 2 - EDGE - 0.5}
        stroke="#FFFFFF"
        strokeOpacity={0.12}
        strokeWidth={1}
        fill="none"
      />
    </Svg>
  );
});

// ─── The label: the album cover, cut round, with the spindle hole ───────────
// It lies on the record inside the turning View, so it spins along with it.
function Label({ size, cover }: { size: number; cover: string | null }) {
  const label = LABEL_R * 2 * size;
  const hole = HOLE_R * 2 * size;
  return (
    <View style={[StyleSheet.absoluteFill, styles.centred]}>
      <CoverImage source={cover} size={label} radius={label / 2} />
      {/* A thin dark edge, where the label meets the vinyl. */}
      <View
        style={[
          styles.labelEdge,
          { width: label + 2, height: label + 2, borderRadius: label / 2 + 1 },
        ]}
      />
      <View
        style={[
          styles.hole,
          { width: hole, height: hole, borderRadius: hole / 2 },
        ]}
      />
    </View>
  );
}

// ─── The shine: light reflecting in the grooves ─────────────────────────────
// One lamp, up and to the left of the turntable. It never moves, so neither
// does its light: the record turns underneath it. On vinyl, a lamp shows as a
// beam from the label to the edge on its own side, and a weaker reflection
// straight across.
// Angles are in degrees, clockwise from the top. A beam is brightest at
// `peak` and fades out over `spread` degrees on both sides.
const BEAMS = [
  { peak: 315, spread: 44, strength: 0.6 }, // top left: the lamp's side
  { peak: 135, spread: 30, strength: 0.24 }, // bottom right: the reflection
];
// SVG can't fade a colour around a circle. So each beam is a stack of very
// faint wedges, each narrower than the last: they add up to a smooth fade.
// (Pure white: the phone rounds a tint this faint into red and blue lines.)
const WEDGES_PER_BEAM = 32;

// One wedge of the vinyl between two angles, from the label to the edge.
function wedgePath(size: number, from: number, to: number) {
  const point = (radius: number, degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    const x = size / 2 + Math.sin(angle) * radius;
    const y = size / 2 - Math.cos(angle) * radius;
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  const inner = LABEL_R * size + 1;
  const outer = size / 2 - EDGE - 0.5;
  return (
    `M ${point(inner, from)} L ${point(outer, from)} ` +
    `A ${outer} ${outer} 0 0 1 ${point(outer, to)} ` +
    `L ${point(inner, to)} A ${inner} ${inner} 0 0 0 ${point(inner, from)} Z`
  );
}

const Shine = memo(function ShineDrawing({ size }: { size: number }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        {/* Brightest halfway the grooves, softer at the label and the edge. */}
        <RadialGradient
          id="shine"
          gradientUnits="userSpaceOnUse"
          cx={size / 2}
          cy={size / 2}
          r={size / 2}
        >
          <Stop offset={LABEL_R * 2} stopColor="#FFFFFF" stopOpacity={0.45} />
          <Stop offset="0.72" stopColor="#FFFFFF" stopOpacity={1} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.6} />
        </RadialGradient>
        {/* The side facing the lamp is a bit lighter, the far side darker. */}
        <LinearGradient id="shade" x1="0.15" y1="0.15" x2="0.85" y2="0.85">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.1} />
          <Stop offset="0.4" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="0.4" stopColor="#000000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.4} />
        </LinearGradient>
      </Defs>
      {/* Over the whole record, the label too: they share the same lamp. */}
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={size / 2 - EDGE}
        fill="url(#shade)"
      />
      {BEAMS.map(({ peak, spread, strength }) =>
        Array.from({ length: WEDGES_PER_BEAM }, (_, i) => {
          const half = spread * Math.pow(1 - i / WEDGES_PER_BEAM, 1.1);
          return (
            <Path
              key={`${peak}-${i}`}
              d={wedgePath(size, peak - half, peak + half)}
              fill="url(#shine)"
              fillOpacity={strength / WEDGES_PER_BEAM}
            />
          );
        }),
      )}
    </Svg>
  );
});

// The tonearm, drawn in its "playing" position. The View around it rotates
// it around the pivot to swing it on and off the record.
const Tonearm = memo(function TonearmDrawing({ size }: { size: number }) {
  // From fractions of the record's size to pixels.
  const px = ({ x, y }: { x: number; y: number }) => ({
    x: x * size,
    y: y * size,
  });
  const pivot = px(PIVOT);
  const weight = px(WEIGHT);
  const bend = px(BEND);
  const head = px(HEAD);
  // The point `part` of the way from one point to another.
  const between = (from: typeof pivot, to: typeof pivot, part: number) =>
    `${from.x + (to.x - from.x) * part} ${from.y + (to.y - from.y) * part}`;
  // Straight, a smooth curve around the bend, and straight again.
  const tube =
    `M ${weight.x} ${weight.y} L ${between(pivot, bend, 0.6)} ` +
    `Q ${bend.x} ${bend.y} ${between(bend, head, 0.4)} L ${head.x} ${head.y}`;

  // A block lying along the arm: the headshell and the counterweight.
  const block = (
    at: typeof pivot,
    towards: typeof pivot,
    length: number,
    width: number,
  ) => {
    const angle =
      (Math.atan2(towards.y - at.y, towards.x - at.x) * 180) / Math.PI;
    return (
      <G rotation={angle} origin={`${at.x}, ${at.y}`}>
        <Rect
          x={at.x - (length * size) / 2}
          y={at.y - (width * size) / 2}
          width={length * size}
          height={width * size}
          rx={size * 0.012}
          fill="url(#armWood)"
          stroke={WOOD_EDGE}
          strokeOpacity={0.45}
          strokeWidth={1}
        />
      </G>
    );
  };

  return (
    <Svg width={size * ARM_WIDTH} height={size}>
      <Defs>
        <LinearGradient id="armWood" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={WOOD_LIGHT} />
          <Stop offset="1" stopColor={WOOD_DARK} />
        </LinearGradient>
      </Defs>
      {/* A soft shadow, away from the lamp at the top left. */}
      <Path
        d={tube}
        transform={`translate(${size * 0.014}, ${size * 0.018})`}
        stroke="#000000"
        strokeOpacity={0.3}
        strokeWidth={size * 0.03}
        fill="none"
      />
      {/* The metal tube, with a light line along the middle. */}
      <Path
        d={tube}
        stroke={METAL_EDGE}
        strokeWidth={size * 0.024}
        fill="none"
      />
      <Path d={tube} stroke="#FFFFFF" strokeWidth={size * 0.012} fill="none" />
      {block(weight, pivot, 0.115, 0.075)}
      {block(head, bend, 0.14, 0.078)}
      {/* The round pivot, with a small pin in the middle. */}
      <Circle
        cx={pivot.x}
        cy={pivot.y}
        r={size * 0.075}
        fill="url(#armWood)"
        stroke={WOOD_EDGE}
        strokeOpacity={0.45}
        strokeWidth={1}
      />
      <Circle cx={pivot.x} cy={pivot.y} r={size * 0.013} fill="#FFFFFF" />
    </Svg>
  );
});

// ─── The whole turntable ────────────────────────────────────────────────────
type Props = {
  size: number; // diameter of the record in pixels
  isPlaying: boolean;
  cover: string | null; // the album cover on the label, e.g. song.coverArt
};

// Only a picture: it can't be tapped. Play/pause is the round button next
// to the song title on the Queue page.
export function Turntable({ size, isPlaying, cover }: Props) {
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
      {/* Only this View turns. The drawing inside stays the same, so the
            phone just rotates the finished picture, which is very cheap. */}
      <Animated.View
        style={{ transform: [{ rotate }] }}
        renderToHardwareTextureAndroid
      >
        <Record size={size} />
        <Label size={size} cover={cover} />
      </Animated.View>

      {/* The lamp's light: outside the turning View, so it stays put. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Shine size={size} />
      </View>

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

const styles = StyleSheet.create({
  centred: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelEdge: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 0, 0, 0.55)',
  },
  hole: {
    position: 'absolute',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
});
