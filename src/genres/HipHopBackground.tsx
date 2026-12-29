import { memo, useMemo } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, {
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useFlow } from '../hooks/useFlow';
import { GRAFFITI } from './graffiti';
import { between, PATH, spread, wave } from './motion';

const LIME = '#A3E635';

// ─── The wall ──────────────────────────────────────────────────────────────

const MORTAR = '#0B090F'; // between the bricks
const SHADES = ['#1D1922', '#211C28', '#25202D', '#2A2436', '#1A171E'];
const BRICK = 1 / 6.1; // how wide a brick is, 0–1 of the screen
const GAP = 3; // between two bricks, in pixels
const GRAIN = 900; // how many specks make the bricks rough

// ─── The graffiti ──────────────────────────────────────────────────────────

type Tag = {
  word: keyof typeof GRAFFITI;
  x: number; // its middle, 0–1 across the screen
  y: number; // and 0–1 from the top
  width: number; // 0–1 of the screen
  turn: number; // in degrees
  color: string;
  opacity: number; // low = old paint that has nearly worn off
  bold?: number; // makes thin letters fatter
};

const TAGS: Tag[] = [
  // Old, faded paint, underneath the rest.
  tag('bars', 0.135, 0.212, 0.17, -5, '#8E8A99', 0.22, 2),
  tag('raw', 0.89, 0.412, 0.17, -12, '#6D4FA3', 0.32, 3),
  tag('cypher', 0.22, 0.503, 0.28, -3, '#9A93AD', 0.12),
  tag('round', 0.82, 0.565, 0.42, -2, LIME, 0.13),
  tag('spitFire', 0.16, 0.6, 0.24, 6, '#9A93AD', 0.13),
  // Fresh paint.
  tag('drop', 0.34, 0.103, 0.26, -7, '#E169AC', 0.88),
  tag('flow', 0.76, 0.099, 0.2, 8, '#22B8D6', 0.86, 3),
  tag('yo', 0.88, 0.203, 0.15, -6, '#DDB01C', 0.86, 7),
  tag('bars48', 0.895, 0.277, 0.19, 13, '#E8803A', 0.82),
  tag('rhyme', 0.105, 0.293, 0.17, -12, '#D55C9E', 0.78),
  tag('mic', 0.035, 0.372, 0.15, -90, '#DDB01C', 0.84, 7),
  tag('k', 0.9, 0.357, 0.08, 6, '#9277E0', 0.86, 4),
  tag('live', 0.09, 0.444, 0.14, -4, '#7FBF2E', 0.82),
  tag('spitItRaw', 0.62, 0.501, 0.25, -4, '#7DB52F', 0.72, 1),
  tag('noMercy', 0.89, 0.456, 0.2, -8, '#D55C9E', 0.74),
];

function tag(
  word: Tag['word'],
  x: number,
  y: number,
  width: number,
  turn: number,
  color: string,
  opacity: number,
  bold = 0,
): Tag {
  return { word, x, y, width, turn, color, opacity, bold };
}

// ─── The music notes ───────────────────────────────────────────────────────

type Note = {
  side: 'left' | 'right'; // where it comes in
  y: number; // 0–1 from the top
  size: number; // in pixels
  seconds: number; // until it comes again
  start: number; // how far it already is at the beginning, 0–1
  double: boolean; // ♫ instead of ♪
};

const NOTES: Note[] = [
  { side: 'left', y: 0.25, size: 24, seconds: 17, start: 0.86, double: false },
  { side: 'right', y: 0.33, size: 28, seconds: 19, start: 0.45, double: true },
  { side: 'left', y: 0.38, size: 26, seconds: 21, start: 0.35, double: true },
  { side: 'right', y: 0.49, size: 22, seconds: 18, start: 0.95, double: false },
  { side: 'left', y: 0.5, size: 24, seconds: 23, start: 0.62, double: false },
  { side: 'right', y: 0.21, size: 26, seconds: 22, start: 0.2, double: true },
];

const NOTE_LIGHT = 0.4; // how bright a note gets, 0–1
const VISIBLE = 0.55; // the part of its time a note can be seen
const REACH = 0.11; // how far into the screen it floats, 0–1: up to the cover
const RISE = 46; // and how far up, in pixels

// Hip hop and rap: a brick wall full of graffiti at night. The wall never
// moves. Now and then a quiet music note floats in from the left or the right
// and fades away again. Those stand still while the music is paused.
export function HipHopBackground({ isPlaying }: { isPlaying: boolean }) {
  const time = useFlow(isPlaying);
  return (
    <View style={StyleSheet.absoluteFill}>
      <Wall />
      {NOTES.map((note, i) => (
        <FloatingNote key={i} note={note} time={time} />
      ))}
    </View>
  );
}

// ─── Drawing the wall ──────────────────────────────────────────────────────

// All bricks, as one drawing per shade.
function bricks(width: number, height: number): string[] {
  const w = width * BRICK;
  const h = w * 0.44;
  const paths = SHADES.map(() => '');
  for (let row = 0; row * h < height; row++) {
    // Every other row starts half a brick further.
    for (let n = 0; n * w < width + w; n++) {
      const x = (n - (row % 2) / 2) * w + GAP / 2;
      const y = row * h + GAP / 2;
      const shade = Math.floor(scatter(row * 31 + n + 1) * SHADES.length);
      paths[shade] += `M${x + 1.5} ${y}h${w - GAP - 3}l1.5 1.5v${
        h - GAP - 3
      }l-1.5 1.5h${3 + GAP - w}l-1.5 -1.5v${3 + GAP - h}z`;
    }
  }
  return paths;
}

// Looks random, but is the same every time.
const scatter = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

// Tiny specks all over the wall.
function grain(width: number, height: number): string {
  return Array.from({ length: GRAIN }, (_, n) => {
    const x = scatter(n + 1) * width;
    const y = scatter(n + 5001) * height;
    const size = between([0.5, 1.5], spread(n + 1, 0.618));
    return `M${x.toFixed(1)} ${y.toFixed(1)}h${size}v${size}h${-size}z`;
  }).join('');
}

const Wall = memo(function WallView() {
  const { width, height } = useWindowDimensions();
  const { shades, specks } = useMemo(
    () => ({ shades: bricks(width, height), specks: grain(width, height) }),
    [width, height],
  );
  return (
    <Svg width={width} height={height}>
      <Defs>
        {/* Darker at the top and black at the bottom, so the buttons and the
            timeline stay easy to see. */}
        <LinearGradient id="night" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#000" stopOpacity={0.55} />
          <Stop offset={0.12} stopColor="#000" stopOpacity={0.12} />
          <Stop offset={0.42} stopColor="#000" stopOpacity={0.1} />
          <Stop offset={0.56} stopColor="#000" stopOpacity={0.55} />
          <Stop offset={0.7} stopColor="#000" stopOpacity={0.93} />
          <Stop offset={0.8} stopColor="#000" stopOpacity={1} />
        </LinearGradient>
        <RadialGradient id="lime" cx="50%" cy="50%" r="50%">
          <Stop offset={0} stopColor={LIME} stopOpacity={0.09} />
          <Stop offset={1} stopColor={LIME} stopOpacity={0} />
        </RadialGradient>
        {TAGS.map(({ word, color }) => (
          <RadialGradient
            key={word}
            id={`mist-${word}`}
            cx="50%"
            cy="50%"
            r="50%"
          >
            <Stop offset={0} stopColor={color} stopOpacity={0.22} />
            <Stop offset={1} stopColor={color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>

      <Rect width={width} height={height} fill={MORTAR} />
      {shades.map((path, i) => (
        <Path key={i} d={path} fill={SHADES[i]} />
      ))}
      <Path d={specks} fill="#B9AECB" fillOpacity={0.13} />

      {TAGS.map(item => (
        <SprayedWord
          key={item.word}
          item={item}
          width={width}
          height={height}
        />
      ))}

      <Rect width={width} height={height} fill="url(#night)" />
      <Ellipse
        cx={width / 2}
        cy={height * 0.63}
        rx={width * 0.75}
        ry={height * 0.13}
        fill="url(#lime)"
      />
    </Svg>
  );
});

// One word: a mist of spray paint, a dark shadow and the letters.
function SprayedWord({
  item,
  width,
  height,
}: {
  item: Tag;
  width: number;
  height: number;
}) {
  const { word, x, y, turn, color, opacity, bold } = item;
  const drawing = GRAFFITI[word];
  const scale = (item.width * width) / drawing.width;
  const letters = {
    d: drawing.path,
    strokeWidth: bold,
    strokeLinejoin: 'round',
  } as const;
  return (
    <G
      transform={`translate(${x * width} ${
        y * height
      }) rotate(${turn}) scale(${scale}) translate(${-drawing.width / 2} ${
        -drawing.height / 2
      })`}
    >
      <Ellipse
        cx={drawing.width / 2}
        cy={drawing.height / 2}
        rx={drawing.width * 0.62}
        ry={drawing.height * 0.95}
        fill={`url(#mist-${word})`}
        opacity={opacity}
      />
      <G transform="translate(6 6)" opacity={opacity * 0.7}>
        <Path {...letters} fill="#0A0713" stroke="#0A0713" />
      </G>
      <G opacity={opacity}>
        <Path {...letters} fill={color} stroke={color} />
      </G>
    </G>
  );
}

// ─── Drawing the notes ─────────────────────────────────────────────────────

const FloatingNote = memo(function FloatingNoteView({
  note,
  time,
}: {
  note: Note;
  time: Animated.Value;
}) {
  const { width, height } = useWindowDimensions();
  const { side, y, size, seconds, start, double } = note;

  const moves = useMemo(() => {
    // 0–1 through its time; it can be seen until VISIBLE.
    const way = Animated.modulo(
      Animated.add(Animated.divide(time, seconds), start),
      1,
    );
    const from = side === 'left' ? -size : width;
    const to = side === 'left' ? width * REACH - size : width * (1 - REACH);
    return {
      opacity: way.interpolate({
        inputRange: [0, VISIBLE * 0.3, VISIBLE * 0.6, VISIBLE, 1],
        outputRange: [0, NOTE_LIGHT, NOTE_LIGHT, 0, 0],
      }),
      transform: [
        {
          // Quickest at the edge, then slower and slower.
          translateX: way.interpolate({
            inputRange: PATH,
            outputRange: PATH.map(at => {
              const left = 1 - Math.min(1, at / VISIBLE);
              return between([from, to], 1 - left * left);
            }),
          }),
        },
        {
          translateY: way.interpolate({
            inputRange: [0, VISIBLE, 1],
            outputRange: [y * height, y * height - RISE, y * height - RISE],
          }),
        },
        {
          rotate: way.interpolate({
            inputRange: PATH,
            outputRange: PATH.map(at => `${7 * wave((at / VISIBLE) * 0.8)}deg`),
          }),
        },
      ],
    };
  }, [time, width, height, side, y, size, seconds, start]);

  return (
    <Animated.View style={[styles.note, moves]} renderToHardwareTextureAndroid>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {double ? (
          <Path
            fill="#EDE9FE"
            d="M8 3.5L21 1V16.2A3.4 2.7 -18 1 1 19 13.8V6.6L10 8.4V19.2A3.4 2.7 -18 1 1 8 16.8Z"
          />
        ) : (
          <Path
            fill="#EDE9FE"
            d="M11 1.5H13C13.3 5.5 19 6.5 18.2 13C17.2 10.2 15.5 9.2 13 8.8V18.8A3.8 3 -18 1 1 11 16.2Z"
          />
        )}
      </Svg>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  note: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
