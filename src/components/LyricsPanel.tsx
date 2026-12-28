import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useMemo, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Text as SvgText } from 'react-native-svg';
import { useLyrics } from '../hooks/useLyrics';
import { usePlaybackClock } from '../hooks/usePlaybackClock';
import { playbackSeconds } from '../player/audioEngine';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import {
  LyricLine,
  LyricRow,
  makeRows,
  scrollSteps,
  VISIBLE_ROWS,
} from '../utils/lyrics';

const FONT_SIZE = 21;
const TAIL = 44; // the glow behind the pulse
// The hollow letters: a thin violet line, and inside almost the background.
const HOLLOW_LINE = '#6A58A8';
const HOLLOW_FILL = '#21163C';

// The Lyrics panel of the player: karaoke. Four rows of hollow text; a white
// pulse comes in from the left and fills the words as they're sung.
export function LyricsPanel({ song }: { song: Song }) {
  const result = useLyrics(song);
  if (result.status === 'loading') return <Note text="Finding the lyrics…" />;
  if (result.status === 'error') {
    return <Note text="Can't get the lyrics. Check your connection." />;
  }
  if (result.status === 'none') {
    return <Note text="No lyrics found for this song." />;
  }
  const { lines, plain, instrumental } = result.lyrics;
  if (instrumental) return <Note text="This song has no words." />;
  if (lines.length === 0) return <PlainText text={plain ?? ''} />;
  return <Karaoke key={song.id} lines={lines} />;
}

const Note = ({ text }: { text: string }) => (
  <Text style={styles.note}>{text}</Text>
);

// Without times there's nothing to follow, so you scroll it yourself.
const PlainText = ({ text }: { text: string }) => (
  <ScrollView showsVerticalScrollIndicator={false}>
    <Text style={styles.plain}>{text}</Text>
  </ScrollView>
);

function Karaoke({ lines }: { lines: LyricLine[] }) {
  const [box, setBox] = useState<{ width: number; height: number }>();
  const [rows, setRows] = useState<LyricRow[]>();
  return (
    <View
      style={styles.panel}
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        setBox({ width, height });
      }}
    >
      {/* Invisible: only to let the phone break the lines into rows that fit,
          and tell how wide each one is. */}
      <Text
        style={[styles.text, styles.measure]}
        allowFontScaling={false}
        textBreakStrategy="balanced" // no single word on a row of its own
        lineBreakStrategyIOS="standard"
        accessible={false}
        onTextLayout={({ nativeEvent }) =>
          setRows(makeRows(lines, nativeEvent.lines))
        }
      >
        {lines.map(line => line.text).join('\n')}
      </Text>
      {box && rows && rows.length > 0 && <Rows rows={rows} box={box} />}
    </View>
  );
}

// Everything that moves is tied to one clock (the time in the song), so the
// text, the pulse and the scrolling can never get out of step.
function Rows({
  rows,
  box,
}: {
  rows: LyricRow[];
  box: { width: number; height: number };
}) {
  const clock = usePlaybackClock();
  const rowHeight = box.height / VISIBLE_ROWS;
  const steps = useMemo(() => scrollSteps(rows), [rows]);

  // Rows come in at the bottom and leave at the top.
  const scroll = useMemo(() => {
    if (steps.length === 0) return 0;
    return clock.interpolate({
      inputRange: steps.flatMap(({ from, to }) => [from, to]),
      outputRange: steps.flatMap((_, i) => [
        -i * rowHeight,
        -(i + 1) * rowHeight,
      ]),
      extrapolate: 'clamp',
    });
  }, [clock, steps, rowHeight]);

  // Only the rows in and around view exist. This is the one at the top.
  const [top, setTop] = useState(() => topAt(steps));
  useEffect(() => {
    const timer = setInterval(() => setTop(topAt(steps)), 250);
    return () => clearInterval(timer);
  }, [steps]);
  const first = Math.max(0, top - 1);

  return (
    <Animated.View style={{ transform: [{ translateY: scroll }] }}>
      {rows.slice(first, top + VISIBLE_ROWS + 3).map((row, i) => (
        <Row
          key={first + i}
          row={row}
          top={(first + i) * rowHeight}
          height={rowHeight}
          panelWidth={box.width}
          clock={clock}
          rest={row.start - (rows[first + i - 1]?.end ?? 0)}
          comes={steps[first + i - VISIBLE_ROWS]}
          goes={steps[first + i]}
        />
      ))}
    </Animated.View>
  );
}

// How many times the rows have moved up by now.
function topAt(steps: { from: number }[]): number {
  const now = playbackSeconds();
  const next = steps.findIndex(({ from }) => from > now);
  return next < 0 ? steps.length : next;
}

type Step = { from: number; to: number };

const Row = memo(function RowView({
  row,
  top,
  height,
  panelWidth,
  clock,
  rest,
  comes,
  goes,
}: {
  row: LyricRow;
  top: number;
  height: number;
  panelWidth: number;
  clock: Animated.Value;
  rest: number; // seconds of silence before this row
  comes?: Step; // when it scrolls in; nothing = there from the start
  goes?: Step; // when it scrolls out
}) {
  const { width, start, end, times, xs } = row;
  const left = (panelWidth - width) / 2;

  const moves = useMemo(() => {
    const during = (inputRange: number[], outputRange: number[]) =>
      clock.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
    // After a silence the pulse takes its time to come in; between two rows
    // it has to hurry.
    const lead = Math.min(0.9, Math.max(0.2, rest));
    const before = start - lead;
    return {
      // The white text is in a box that's as wide as the row and moves in from
      // the left. The text inside moves the other way, so it stays in place
      // and only shows where the box is.
      box: during(
        times,
        xs.map(x => x - width),
      ),
      inside: during(
        times,
        xs.map(x => width - x),
      ),
      pulse: during([before, ...times], [-left - TAIL, ...xs]),
      pulseOpacity: during(
        [before, before + 0.1, end, end + 0.3],
        [0, 1, 1, 0],
      ),
      // Fades at the edges of the panel.
      opacity: comes
        ? goes
          ? during(
              [
                comes.from,
                comes.to,
                Math.max(goes.from, comes.to),
                Math.max(goes.to, comes.to),
              ],
              [0, 1, 1, 0],
            )
          : during([comes.from, comes.to], [0, 1])
        : goes
        ? during([goes.from, goes.to], [1, 0])
        : 1,
    };
  }, [clock, times, xs, width, start, end, left, rest, comes, goes]);

  return (
    <Animated.View
      style={[styles.row, { top, height, opacity: moves.opacity }]}
    >
      <View style={[styles.rowText, { left, width }]}>
        <Letters text={row.text} width={width} hollow />
        <Animated.View
          style={[
            styles.fill,
            { width, transform: [{ translateX: moves.box }] },
          ]}
        >
          <Animated.View style={{ transform: [{ translateX: moves.inside }] }}>
            <Letters text={row.text} width={width} />
          </Animated.View>
        </Animated.View>
        <Animated.View
          style={[
            styles.pulse,
            {
              opacity: moves.pulseOpacity,
              transform: [{ translateX: moves.pulse }],
            },
          ]}
        >
          <LinearGradient
            colors={['rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, 0.22)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.tail}
          />
          <View style={styles.head} />
        </Animated.View>
      </View>
    </Animated.View>
  );
});

const LETTERS_HEIGHT = Math.round(FONT_SIZE * 1.5);

// Drawn as a shape, because normal text can't be hollow.
const Letters = memo(function LettersView({
  text,
  width,
  hollow = false,
}: {
  text: string;
  width: number;
  hollow?: boolean;
}) {
  const shape = {
    x: 0,
    y: FONT_SIZE * 1.1,
    fontSize: FONT_SIZE,
    fontWeight: '700',
    textLength: width, // exactly the width that was measured
  } as const;
  return (
    <Svg width={width} height={LETTERS_HEIGHT} style={styles.letters}>
      {/* The outline, and the inside on top of it. The font builds letters
          from overlapping shapes; this hides the lines where they cross. */}
      {hollow && (
        <SvgText {...shape} fill="none" stroke={HOLLOW_LINE} strokeWidth={1.8}>
          {text}
        </SvgText>
      )}
      <SvgText {...shape} fill={hollow ? HOLLOW_FILL : colors.white}>
        {text}
      </SvgText>
    </Svg>
  );
});

const styles = StyleSheet.create({
  note: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
  },
  plain: {
    color: colors.textPrimary,
    fontSize: 17,
    lineHeight: 27,
    textAlign: 'center',
  },
  panel: {
    flex: 1,
    overflow: 'hidden', // rows appear and disappear at the edges
  },
  text: {
    fontSize: FONT_SIZE,
    fontWeight: '700',
  },
  measure: {
    position: 'absolute',
    left: 6,
    right: 6,
    opacity: 0,
  },
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    justifyContent: 'center',
  },
  rowText: {
    height: LETTERS_HEIGHT,
  },
  letters: {
    overflow: 'visible',
  },
  fill: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  // Its right side is at the place that's being sung.
  pulse: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: -TAIL,
    width: TAIL,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tail: {
    flex: 1,
    height: '80%',
  },
  head: {
    width: 3,
    height: '100%',
    borderRadius: 1.5,
    backgroundColor: colors.white,
    boxShadow: '0 0 10px 2px rgba(255, 255, 255, 0.7)',
  },
});
