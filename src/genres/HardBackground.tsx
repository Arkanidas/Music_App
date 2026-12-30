import { memo, ReactNode, useMemo } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { LiveBeat, useBeat } from '../hooks/useBeat';
import { useFlow } from '../hooks/useFlow';
import { PATH } from './motion';

const JUMP = 0.08; // how much bigger the background gets on a kick, 0–1

// ─── The tunnel ────────────────────────────────────────────────────────────

const LINES = 14; // of each colour
const LINE_WIDTH = 0.26; // of the room there is for each, 0–1
const ZOOM = 1.9; // how far it zooms in; 1 = not at all
// Two layers that turn against each other and zoom at different times.
const TUNNEL: Layer[] = [
  { color: '#E11D48', light: 0.5, turn: 30, zoom: 5, start: 0 },
  { color: '#9333EA', light: 0.5, turn: -36, zoom: 7, start: 0.5 },
];
type Layer = {
  color: string;
  light: number; // how bright it is, 0–1
  turn: number; // seconds for one time around; less than 0 = to the left
  zoom: number; // seconds for once in and out
  start: number; // where in its zoom it begins, 0–1
};

// ─── The rings ─────────────────────────────────────────────────────────────

const RINGS = 4; // each lives for this many beats
const RING_LIGHT = 0.85;
// On every beat, every ring takes another one of these.
const COLORS = [
  '#FF2D60',
  '#FF4DDB',
  '#A855F7',
  '#4F7BFF',
  '#22E0FF',
  '#2BFF9A',
  '#D4FF3A',
  '#FFB020',
];
const COLOR_BEATS = 32; // then the same colours come back

// Hardstyle, hardcore, frenchcore…: a tunnel of red and violet light turns
// behind the cover and zooms in and out. On every kick of the drum it jumps,
// a ring bursts out, and all rings change colour. When the drum is silent, so
// is all that.
export function HardBackground({
  isPlaying,
  songId,
}: {
  isPlaying: boolean;
  songId: string | null;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const time = useFlow(isPlaying);
  const beat = useBeat(songId);
  // The middle of the cover (see PlayerScreen.tsx).
  const middle =
    insets.top + 52 + Math.min(width * 0.78, height * 0.36, 364) / 2;

  const jump = useMemo(() => {
    if (!beat) return 1;
    // At its biggest right on the kick, then quickly back.
    const push = Animated.modulo(beat.count, 1).interpolate({
      inputRange: PATH,
      outputRange: PATH.map(at => JUMP * (1 - at) ** 4),
    });
    return Animated.add(1, Animated.multiply(push, beat.kick));
  }, [beat]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, styles.dark]} />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: [width / 2, middle, 0] },
          { transform: [{ scale: jump }] },
        ]}
      >
        <Glow middle={middle} />
        {TUNNEL.map(layer => (
          <Tunnel key={layer.color} layer={layer} middle={middle} time={time} />
        ))}
        {beat &&
          Array.from({ length: RINGS }, (_, i) => (
            <Ring key={i} place={i} middle={middle} beat={beat} />
          ))}
      </Animated.View>
      <Shade />
    </View>
  );
}

// A drawing over the whole screen without sharp edges. It's drawn small and
// then stretched: nobody sees the difference, and it's much less work for the
// phone, which has to move all of this on every kick.
const SMALLER = 4;
const EXTRA = 16; // sticks out on every side, or the edges would be too light
function SoftDrawing({
  fill,
  children,
}: {
  fill: string;
  children: ReactNode; // what the fill looks like
}) {
  const { width, height } = useWindowDimensions();
  const w = width + EXTRA * 2;
  const h = height + EXTRA * 2;
  return (
    <View
      style={[styles.stretched, { width: w / SMALLER, height: h / SMALLER }]}
      renderToHardwareTextureAndroid
    >
      <Svg
        width={w / SMALLER}
        height={h / SMALLER}
        viewBox={`${-EXTRA} ${-EXTRA} ${w} ${h}`}
      >
        {children}
        <Rect x={-EXTRA} y={-EXTRA} width={w} height={h} fill={fill} />
      </Svg>
    </View>
  );
}

// The violet light behind the cover.
const Glow = memo(function GlowView({ middle }: { middle: number }) {
  const { width } = useWindowDimensions();
  return (
    <SoftDrawing fill="url(#glow)">
      <Defs>
        <RadialGradient
          id="glow"
          gradientUnits="userSpaceOnUse"
          cx={width / 2}
          cy={middle}
          rx={width * 0.95}
          ry={width * 1.05}
        >
          <Stop offset={0} stopColor="#A23A9E" stopOpacity={0.6} />
          <Stop offset={0.45} stopColor="#8A2F80" stopOpacity={0.45} />
          <Stop offset={0.75} stopColor="#5E1638" stopOpacity={0.25} />
          <Stop offset={1} stopColor="#3A0714" stopOpacity={0} />
        </RadialGradient>
      </Defs>
    </SoftDrawing>
  );
});

// Drawn this much smaller and then stretched, like SoftDrawing.
const TUNNEL_SMALLER = 6;

// One layer of the tunnel. Along every line, bright and dark parts follow each
// other, further apart towards you. That gives the depth: when it zooms, they
// rush past.
const Tunnel = memo(function TunnelView({
  layer,
  middle,
  time,
}: {
  layer: Layer;
  middle: number;
  time: Animated.Value;
}) {
  const { width, height } = useWindowDimensions();
  const { color, light, turn, zoom, start } = layer;
  // Reaches the furthest corner, however it's turned.
  const reach = Math.hypot(width / 2, Math.max(middle, height - middle));
  const size = (reach * 2) / TUNNEL_SMALLER;

  const transform = useMemo(
    () => [
      {
        rotate: Animated.modulo(
          Animated.divide(time, Math.abs(turn)),
          1,
        ).interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', turn > 0 ? '360deg' : '-360deg'],
        }),
      },
      {
        scale: Animated.modulo(
          Animated.add(Animated.divide(time, zoom), start),
          1,
        ).interpolate({
          inputRange: PATH,
          outputRange: PATH.map(
            at =>
              TUNNEL_SMALLER * ZOOM ** (0.5 - 0.5 * Math.cos(at * 2 * Math.PI)),
          ),
        }),
      },
    ],
    [time, turn, zoom, start],
  );
  const lines = useMemo(() => {
    const half = ((Math.PI * 2) / LINES / 2) * LINE_WIDTH;
    return Array.from({ length: LINES }, (_, i) => {
      const angle = (i / LINES) * Math.PI * 2;
      const at = (a: number) =>
        `${50 + 50 * Math.cos(a)} ${50 + 50 * Math.sin(a)}`;
      return `M50 50L${at(angle - half)}L${at(angle + half)}Z`;
    }).join('');
  }, []);

  return (
    <Animated.View
      style={[
        styles.floating,
        { left: (width - size) / 2, top: middle - size / 2, transform },
      ]}
      renderToHardwareTextureAndroid
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient
            id="line"
            gradientUnits="userSpaceOnUse"
            cx={50}
            cy={50}
            r={50}
          >
            {DEPTHS.map((depth, i) => (
              <Stop
                key={depth}
                offset={depth}
                stopColor={color}
                stopOpacity={light * (i % 2 ? 1 : 0.3)}
              />
            ))}
          </RadialGradient>
        </Defs>
        <Path d={lines} fill="url(#line)" />
        {/* The walls of the tunnel. */}
        {DEPTHS.filter((_, i) => i % 2).map(depth => (
          <Circle
            key={depth}
            cx={50}
            cy={50}
            r={50 * depth}
            fill="none"
            stroke={color}
            strokeOpacity={light * 0.6}
            strokeWidth={1.6 * depth}
          />
        ))}
      </Svg>
    </Animated.View>
  );
});
// Where the bright and dark parts are: each this much further than the last.
const DEPTHS = Array.from({ length: 9 }, (_, i) => 1.32 ** (i - 8));

// Any colour except the last one.
function otherColor(last?: string) {
  const others = COLORS.filter(color => color !== last);
  return others[Math.floor(Math.random() * others.length)];
}

// One of the rings. They take turns: each beat the next one bursts out.
const Ring = memo(function RingView({
  place,
  middle,
  beat,
}: {
  place: number;
  middle: number;
  beat: LiveBeat;
}) {
  const { width } = useWindowDimensions();
  const size = width * 0.9; // drawn like this, and then made bigger

  const moves = useMemo(() => {
    // 0 = its kick is now, 1 = gone.
    const age = Animated.divide(
      Animated.modulo(Animated.add(beat.count, RINGS - place), RINGS),
      RINGS,
    );
    const follow = (path: (at: number) => number) =>
      age.interpolate({ inputRange: PATH, outputRange: PATH.map(path) });
    return {
      opacity: Animated.multiply(
        follow(at => RING_LIGHT * (1 - at) ** 1.3),
        beat.kick,
      ),
      // Fast at first, then slower.
      transform: [{ scale: follow(at => 0.75 + 1.65 * (1 - (1 - at) ** 2)) }],
    };
  }, [beat, place]);

  // Keeps its colour for a whole beat, and then changes at once.
  const borderColor = useMemo(() => {
    const colors: string[] = [];
    for (let i = 0; i < COLOR_BEATS; i++)
      colors.push(otherColor(colors[i - 1]));
    return Animated.modulo(beat.count, COLOR_BEATS).interpolate({
      inputRange: colors.flatMap((_, i) => [i, i + 0.999]),
      outputRange: colors.flatMap(color => [color, color]),
    });
  }, [beat]);

  const circle = { width: size, height: size, borderRadius: size / 2 };
  return (
    <Animated.View
      style={[
        styles.floating,
        circle,
        { left: (width - size) / 2, top: middle - size / 2 },
        moves,
      ]}
    >
      <Animated.View
        style={[styles.floating, circle, styles.ringGlow, { borderColor }]}
      />
      <Animated.View
        style={[styles.floating, circle, styles.ring, { borderColor }]}
      />
    </Animated.View>
  );
});

// Darker behind the title, the timeline and the buttons, so those stay easy
// to see.
const Shade = memo(function ShadeView() {
  return (
    <SoftDrawing fill="url(#shade)">
      <Defs>
        <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#050104" stopOpacity={0.45} />
          <Stop offset={0.15} stopColor="#050104" stopOpacity={0} />
          <Stop offset={0.46} stopColor="#050104" stopOpacity={0} />
          <Stop offset={0.56} stopColor="#050104" stopOpacity={0.55} />
          <Stop offset={0.74} stopColor="#050104" stopOpacity={0.72} />
          <Stop offset={0.92} stopColor="#050104" stopOpacity={0.95} />
        </LinearGradient>
      </Defs>
    </SoftDrawing>
  );
});

const styles = StyleSheet.create({
  dark: {
    backgroundColor: '#0B0206',
  },
  floating: {
    position: 'absolute',
  },
  ring: {
    borderWidth: 2.5,
  },
  ringGlow: {
    borderWidth: 14,
    opacity: 0.22,
  },
  stretched: {
    position: 'absolute',
    left: -EXTRA,
    top: -EXTRA,
    transformOrigin: 'top left',
    transform: [{ scale: SMALLER }],
  },
});
