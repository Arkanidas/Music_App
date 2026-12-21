import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';
import { shiftHex, withAlpha } from '../utils/color';

type Props = {
  color: string; // hex, e.g. "#7A25D0"
};

// A full-screen background lit in `color`, as if a wide light above the
// screen shines down on it: strong and bright at the top, getting darker
// and more see-through further down, until only the app's dark background
// is left. When the colour changes, the new light fades in over the old.
export function SpotlightBackground({ color }: Props) {
  // Two copies of the light: `below` shows the colour from before, `above`
  // the new one fading in on top. Both start as the first colour.
  const [layers, setLayers] = useState({ below: color, above: color });
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    setLayers(current =>
      current.above === color
        ? current
        : { below: current.above, above: color },
    );
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start();
  }, [color, fade]);

  return (
    <View style={styles.fill} pointerEvents="none">
      <Light color={layers.below} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <Light color={layers.above} />
      </Animated.View>
    </View>
  );
}

// One coloured light, drawn as two stacked top-to-bottom gradients.
function Light({ color }: { color: string }) {
  return (
    <>
      {/* The colour itself: full strength at the top, then darker and more
          see-through, gone by three quarters of the way down. */}
      <LinearGradient
        colors={[
          withAlpha(color, 0.95),
          withAlpha(shiftHex(color, -0.35), 0.65),
          withAlpha(shiftHex(color, -0.6), 0.28),
          withAlpha(colors.background, 0),
        ]}
        locations={[0, 0.3, 0.55, 0.78]}
        style={StyleSheet.absoluteFill}
      />
      {/* The light source: a brighter band along the very top edge, as if
          the light is closest there. */}
      <LinearGradient
        colors={[withAlpha(shiftHex(color, 0.3), 0.55), withAlpha(color, 0)]}
        locations={[0, 0.25]}
        style={StyleSheet.absoluteFill}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
  },
});
