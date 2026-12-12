import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Fragment, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { colors } from '../theme/colors';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export type SortOption<T extends string> = {
  value: T; // e.g. 'recent'
  label: string; // e.g. 'Recent'
  icon: IconName;
};

// <T extends string> makes the menu "generic": it works with any set of
// string values, and TypeScript checks that `selected` and `onSelect`
// use the same ones as `options`.
type Props<T extends string> = {
  visible: boolean;
  options: SortOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
  style?: StyleProp<ViewStyle>; // where to place it (position: 'absolute', top, left…)
};

// A rounded glass menu that fades and grows in when `visible` turns true,
// and fades out when it turns false.
export function SortMenu<T extends string>({
  visible,
  options,
  selected,
  onSelect,
  style,
}: Props<T>) {
  // 0 = hidden, 1 = fully shown. Drives both opacity and scale.
  const progress = useRef(new Animated.Value(0)).current;
  // Stay on screen while the closing animation plays, then unmount.
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
    }
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? 180 : 120,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) {
        setMounted(false);
      }
    });
  }, [visible, progress]);

  if (!mounted) {
    return null;
  }

  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 1],
  });

  return (
    <Animated.View
      style={[
        styles.menu,
        style,
        {
          opacity: progress,
          transform: [{ scale }],
        },
      ]}
    >
      {/* Glass: a faint light from the top over a see-through dark purple. */}
      <LinearGradient
        colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.02)']}
        style={StyleSheet.absoluteFill}
      />

      {options.map((option, index) => {
        const isSelected = option.value === selected;
        return (
          // Fragment groups the divider and the option without adding a View.
          <Fragment key={option.value}>
            {/* The thin grey line between options (like an <hr>),
                skipped before the first one. */}
            {index > 0 && <View style={styles.divider} />}
            <Pressable
              onPress={() => onSelect(option.value)}
              style={({ pressed }) => [
                styles.option,
                pressed && styles.pressed,
              ]}
              accessibilityRole="menuitem"
              accessibilityState={{ selected: isSelected }}
            >
              <MaterialCommunityIcons
                name={option.icon}
                size={18}
                color={isSelected ? colors.accentLight : colors.textSecondary}
              />
              <Text style={[styles.label, isSelected && styles.labelSelected]}>
                {option.label}
              </Text>
              {/* A check mark on the active option. */}
              {isSelected && (
                <MaterialCommunityIcons
                  name="check"
                  size={18}
                  color={colors.accentLight}
                />
              )}
            </Pressable>
          </Fragment>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  menu: {
    width: 210,
    transformOrigin: 'top left', // grow from the corner next to the filter icon
    borderRadius: 20,
    overflow: 'hidden', // clips the gradient and pressed highlight to the corners
    backgroundColor: '#1E1036', // solid dark purple, so the list behind doesn't show through
    borderWidth: 1,
    borderColor: colors.glassBorder,
    // Shadow under the menu (iOS uses shadow*, Android uses elevation).
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  pressed: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  label: {
    flex: 1, // pushes the check mark to the right edge
    marginLeft: 12,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  labelSelected: {
    color: colors.accentLight,
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth, // the thinnest line the screen can draw
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    marginHorizontal: 12,
  },
});
