import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { GenreTheme } from '../data/genreThemes';
import { colors } from '../theme/colors';

type Props = {
  theme: GenreTheme;
  // Where the cover's centre is on screen, so the glow sits behind it.
  glowCenterY: number;
  glowSize: number;
};

// The player page's background: two stage lights shining down from the top
// and a glow behind the cover, in the colours of the song's genre.
// When the genre changes, the new colours fade in over the old ones.
export function GenreBackground({ theme, glowCenterY, glowSize }: Props) {
  // The lights being shown. Normally one; two while fading between genres.
  const [layers, setLayers] = useState([{ theme, key: 0 }]);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    setLayers(old => {
      const top = old[old.length - 1];
      if (top.theme === theme) return old;
      return [top, { theme, key: top.key + 1 }];
    });
  }, [theme]);

  useEffect(() => {
    if (layers.length < 2) return;
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 700,
      useNativeDriver: true,
    }).start(({ finished }) => {
      // Done: keep only the new lights.
      if (finished) setLayers(current => current.slice(-1));
    });
  }, [layers.length, fade]);

  return (
    <Animated.View style={styles.base} pointerEvents="none">
      {layers.map((layer, i) => (
        <Animated.View
          key={layer.key}
          style={[
            StyleSheet.absoluteFill,
            i === layers.length - 1 && layers.length > 1 && { opacity: fade },
          ]}
        >
          <Lights
            theme={layer.theme}
            glowCenterY={glowCenterY}
            glowSize={glowSize}
          />
        </Animated.View>
      ))}
    </Animated.View>
  );
}

// One set of lights: the cover glow and two swaying beams.
function Lights({ theme, glowCenterY, glowSize }: Props) {
  const { width, height } = useWindowDimensions();
  const [pink, purple] = theme.beams;
  return (
    <>
      {/* The glow behind the cover: strongest in the middle, fading out. */}
      <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
        <Defs>
          <RadialGradient
            id="coverGlow"
            cx={width / 2}
            cy={glowCenterY}
            r={glowSize}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={theme.glow} stopOpacity={0.55} />
            <Stop offset="0.5" stopColor={theme.glow} stopOpacity={0.18} />
            <Stop offset="1" stopColor={theme.glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Polygon
          points={`0,0 ${width},0 ${width},${height} 0,${height}`}
          fill="url(#coverGlow)"
        />
      </Svg>

      {/* A beam slanting down to the left, and one straight down the
          middle onto the cover. They sway slowly, out of step. */}
      <Beam
        id="beamA"
        color={pink}
        fromX={width * 0.46}
        toX={-width * 0.15}
        length={height * 0.62}
        spread={width * 0.32}
        swayMs={9000}
      />
      <Beam
        id="beamB"
        color={purple}
        fromX={width * 0.52}
        toX={width * 0.52}
        length={height * 0.5}
        spread={width * 0.42}
        swayMs={7000}
      />
    </>
  );
}

type BeamProps = {
  id: string;
  color: string;
  fromX: number; // where the light starts at the top of the screen
  toX: number; // the middle of where it lands
  length: number; // how far down it reaches
  spread: number; // how wide it is at the bottom
  swayMs: number; // how long one sway back and forth takes
};

// A stage light: a narrow point at the top widening downwards, bright at the
// top and fading out. Three copies of growing width and falling strength
// make its edges soft (phones can't blur SVG cheaply).
function Beam({ id, color, fromX, toX, length, spread, swayMs }: BeamProps) {
  const { width, height } = useWindowDimensions();
  const sway = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, {
          toValue: 1,
          duration: swayMs / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(sway, {
          toValue: 0,
          duration: swayMs / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sway, swayMs]);

  // Turns a few degrees each way around the point where it starts.
  const rotate = sway.interpolate({
    inputRange: [0, 1],
    outputRange: ['-3deg', '3deg'],
  });

  const layers = [
    { scale: 1, opacity: 0.5 },
    { scale: 1.7, opacity: 0.22 },
    { scale: 2.6, opacity: 0.1 },
  ];

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          transformOrigin: `${fromX}px 0px`,
          transform: [{ rotate }],
        },
      ]}
    >
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient
            id={id}
            x1={fromX}
            y1={0}
            x2={toX}
            y2={length}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="0.55" stopColor={color} stopOpacity={0.35} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {layers.map(({ scale, opacity }) => {
          const top = 6 * scale; // half the width at the top
          const bottom = (spread / 2) * scale; // half the width at the bottom
          return (
            <Polygon
              key={scale}
              points={`${fromX - top},0 ${fromX + top},0 ${
                toX + bottom
              },${length} ${toX - bottom},${length}`}
              fill={`url(#${id})`}
              opacity={opacity}
            />
          );
        })}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
  },
});
