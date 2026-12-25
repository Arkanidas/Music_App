import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  findShade,
  HUES,
  hueSwatch,
  SHADE_LIGHTNESS,
  SHADE_STRENGTH,
  shadeColor,
} from '../data/coverOptions';
import { colors } from '../theme/colors';

type Props = {
  selected: string | null; // the picked colour as a hex code
  onSelect: (hex: string) => void;
  width: number; // the space available, so 6 shades fill one row
};

const HUE_SIZE = 46;
const GAP = 10;
const COLUMNS = SHADE_LIGHTNESS.length; // 6

// Two-step colour picker: 1) pick a hue from the row of circles,
// 2) pick a shade of it from the grid (light → dark across, vivid → muted
// down). Every colour in the grid can be picked for the cover.
export function ColorPicker({ selected, onSelect, width }: Props) {
  // Where the picked colour sits in the palette (null = nothing picked,
  // or a colour from outside the palette).
  const spot = findShade(selected);
  // The hue whose shades are shown. Starts at the picked colour's hue.
  const [hueIndex, setHueIndex] = useState(spot?.hueIndex ?? 0);
  const hue = HUES[hueIndex];

  const pickHue = (index: number) => {
    setHueIndex(index);
    // Keep the same shade position in the new hue, so switching hue
    // changes the colour but not how light or strong it is.
    if (spot) {
      onSelect(shadeColor(HUES[index], spot.row, spot.column));
    }
  };

  // Rounded down, so rounding can never push the 6th tile onto a new row.
  const tileWidth = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS);

  return (
    <View style={styles.fill}>
      <Text style={styles.step}>1 · Pick a hue</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // A ScrollView grows to fill free space by default; this one should
        // stay as tall as its circles, so the shades get the extra room.
        style={styles.hueRow}
        contentContainerStyle={styles.hues}
      >
        {HUES.map((h, index) => {
          const active = index === hueIndex;
          return (
            <Pressable
              key={h.name}
              onPress={() => pickHue(index)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={h.name}
              // The active hue gets a white ring around it.
              style={[styles.hueRing, active && styles.hueRingActive]}
            >
              <View style={[styles.hue, { backgroundColor: hueSwatch(h) }]} />
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[styles.step, styles.stepSpaced]}>2 · Pick a shade</Text>
      {/* The grid is 4 rows that share the height left in the panel
          (flex: 1 each), so the shades grow to fill it. On a small phone
          they stop at a minimum height and the panel scrolls instead. */}
      <View style={styles.grid}>
        {SHADE_STRENGTH.map((_, row) => (
          <View
            key={row}
            style={[styles.gridRow, { minHeight: tileWidth * 0.7 }]}
          >
            {SHADE_LIGHTNESS.map((__, column) => {
              const hex = shadeColor(hue, row, column);
              const active = hex === selected;
              // Light shades get a dark check mark, dark ones a white one.
              const lightShade = column < 2;
              return (
                <Pressable
                  key={`${row}-${column}`}
                  onPress={() => onSelect(hex)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${hue.name} shade ${hex}`}
                  style={({ pressed }) => [
                    styles.shade,
                    { backgroundColor: hex },
                    active && styles.shadeActive,
                    pressed && styles.pressed,
                  ]}
                >
                  {active && (
                    <MaterialCommunityIcons
                      name="check"
                      size={22}
                      color={lightShade ? colors.background : '#FFFFFF'}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  stepSpaced: {
    marginTop: 22,
  },
  hueRow: {
    flexGrow: 0,
  },
  hues: {
    gap: 8,
    paddingRight: 8,
  },
  hueRing: {
    width: HUE_SIZE + 8,
    height: HUE_SIZE + 8,
    borderRadius: (HUE_SIZE + 8) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  hueRingActive: {
    borderColor: '#FFFFFF',
  },
  hue: {
    width: HUE_SIZE,
    height: HUE_SIZE,
    borderRadius: HUE_SIZE / 2,
  },
  fill: {
    flex: 1,
  },
  grid: {
    flex: 1,
    gap: GAP,
  },
  gridRow: {
    flex: 1,
    flexDirection: 'row',
    gap: GAP,
  },
  shade: {
    flex: 1, // 6 equal tiles per row
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  shadeActive: {
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  pressed: {
    opacity: 0.75,
  },
});
