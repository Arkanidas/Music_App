import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
};

const HEIGHT = 56;
const PADDING = 5; // space between the outer pill and the white pill

// A pill-shaped switch between a few options. A white pill sits behind the
// active option and slides smoothly to whichever one you tap.
export function PillSwitch<T extends string>({
  options,
  selected,
  onSelect,
}: Props<T>) {
  // The switch's width, measured once it's laid out.
  const [width, setWidth] = useState(0);
  const segment = (width - PADDING * 2) / options.length;
  const index = Math.max(
    0,
    options.findIndex(option => option.value === selected),
  );

  // Where the white pill is, counted in segments (0 = first option).
  // Counting in segments means it doesn't depend on the width.
  const position = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    Animated.spring(position, {
      toValue: index,
      damping: 18,
      stiffness: 200,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
  }, [index, position]);

  const translateX = position.interpolate({
    inputRange: [0, 1],
    outputRange: [0, segment || 0],
  });

  return (
    <View
      style={styles.track}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      {width > 0 && (
        <Animated.View
          style={[
            styles.thumb,
            { width: segment, transform: [{ translateX }] },
          ]}
        />
      )}
      {options.map((option, i) => {
        const active = option.value === selected;
        // How much the white pill is under this option: 1 when it's right
        // here, fading to 0 as it moves one place away. The dark text fades
        // in by that much and the white text fades out, so the label changes
        // colour exactly as the pill slides under it.
        const covered = position.interpolate({
          inputRange: [i - 1, i, i + 1],
          outputRange: [0, 1, 0],
          extrapolate: 'clamp',
        });
        const uncovered = Animated.subtract(1, covered);
        return (
          <Pressable
            key={option.value}
            onPress={() => onSelect(option.value)}
            style={styles.option}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Animated.Text style={[styles.label, { opacity: uncovered }]}>
              {option.label}
            </Animated.Text>
            {/* The same text in dark, stacked on top of the white one. */}
            <Animated.Text
              style={[styles.label, styles.labelOnPill, { opacity: covered }]}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {option.label}
            </Animated.Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: HEIGHT,
    flexDirection: 'row',
    padding: PADDING,
    borderRadius: HEIGHT / 2,
    backgroundColor: 'rgba(11, 7, 20, 0.45)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  thumb: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: (HEIGHT - PADDING * 2) / 2,
    backgroundColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  labelOnPill: {
    position: 'absolute',
    color: colors.background,
  },
});
