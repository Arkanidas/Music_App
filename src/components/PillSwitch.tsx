import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
  // "light": a white pill with dark text (the Edit cover page).
  // "accent": a smaller, glowing purple pill with white text (Settings).
  variant?: 'light' | 'accent';
};

const PADDING = 5; // space between the outer pill and the moving pill
const HEIGHT = { light: 56, accent: 52 };

// A pill-shaped switch between a few options. A pill sits behind the
// active option and slides smoothly to whichever one you tap.
export function PillSwitch<T extends string>({
  options,
  selected,
  onSelect,
  variant = 'light',
}: Props<T>) {
  const height = HEIGHT[variant];
  const accent = variant === 'accent';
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
      style={[styles.track, { height, borderRadius: height / 2 }]}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      {width > 0 && (
        <Animated.View
          style={[
            styles.thumb,
            accent && styles.thumbAccent,
            {
              width: segment,
              borderRadius: (height - PADDING * 2) / 2,
              transform: [{ translateX }],
            },
          ]}
        >
          {accent && (
            <LinearGradient
              colors={[colors.accent, '#8B3DF0']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                StyleSheet.absoluteFill,
                { borderRadius: (height - PADDING * 2) / 2 },
              ]}
            />
          )}
        </Animated.View>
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
            <Animated.Text
              style={[
                styles.label,
                accent && styles.labelAccent,
                { opacity: uncovered },
              ]}
            >
              {option.label}
            </Animated.Text>
            {/* The same text in dark, stacked on top of the white one. */}
            <Animated.Text
              style={[
                styles.label,
                accent ? styles.labelAccentOnPill : styles.labelOnPill,
                { opacity: covered },
              ]}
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
    flexDirection: 'row',
    padding: PADDING,
    backgroundColor: 'rgba(11, 7, 20, 0.45)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  thumb: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    backgroundColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  // The purple pill glows in its own colour instead of a dark shadow.
  thumbAccent: {
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.6,
    shadowRadius: 14,
    elevation: 10,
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
  labelAccent: {
    color: colors.textSecondary,
    fontSize: 16,
  },
  labelAccentOnPill: {
    position: 'absolute',
    color: '#FFFFFF',
    fontSize: 16,
  },
});
