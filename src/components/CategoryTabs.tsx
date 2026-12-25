import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
import { colors } from '../theme/colors';

type Props<T extends string> = {
  categories: readonly T[];
  selected: T;
  onSelect: (category: T) => void;
};

type Box = { x: number; width: number };

const TAB_PADDING = 10;

// A row of text tabs (Objects, Music, Nature…) with a purple line under
// the active one. The line slides and stretches to the tab you tap.
// It scrolls sideways if the tabs don't fit.
export function CategoryTabs<T extends string>({
  categories,
  selected,
  onSelect,
}: Props<T>) {
  // Each tab's position and width, measured after layout.
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const left = useRef(new Animated.Value(0)).current;
  const width = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);

  const target = boxes[selected];
  useEffect(() => {
    if (!target) return;
    if (!placed.current) {
      // First time: jump straight there, no animation.
      left.setValue(target.x);
      width.setValue(target.width);
      placed.current = true;
      return;
    }
    // `left` and `width` are layout values, which the native driver can't
    // animate, so this runs in JavaScript. For one small line that's fine.
    const spring = { damping: 18, stiffness: 220, useNativeDriver: false };
    Animated.parallel([
      Animated.spring(left, { toValue: target.x, ...spring }),
      Animated.spring(width, { toValue: target.width, ...spring }),
    ]).start();
  }, [target, left, width]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.row}
    >
      {categories.map(category => {
        const active = category === selected;
        return (
          <Pressable
            key={category}
            onPress={() => onSelect(category)}
            onLayout={e => {
              // The line spans the text only, not the tab's padding.
              const { x, width: w } = e.nativeEvent.layout;
              const box = { x: x + TAB_PADDING, width: w - TAB_PADDING * 2 };
              setBoxes(prev => ({ ...prev, [category]: box }));
            }}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.label, active && styles.labelActive]}>
              {category}
            </Text>
          </Pressable>
        );
      })}
      {target && <Animated.View style={[styles.line, { left, width }]} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 4,
  },
  tab: {
    paddingHorizontal: TAB_PADDING,
    paddingVertical: 10,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 17,
    fontWeight: '700',
  },
  labelActive: {
    color: colors.textPrimary,
  },
  line: {
    position: 'absolute',
    bottom: 2,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
});
