import { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import {
  COVER_ICONS,
  CoverIcon,
  ICON_TABS,
  iconsForTab,
  IconTab,
  QUICK_COLORS,
} from '../data/coverOptions';
import { colors } from '../theme/colors';
import { CategoryTabs } from './CategoryTabs';
import { PillSwitch } from './PillSwitch';

type Props = {
  background: string; // hex colour
  iconId: string;
  onBackground: (hex: string) => void;
  onIcon: (id: string) => void;
};

type Tab = 'background' | 'emoji';
const TABS: { value: Tab; label: string }[] = [
  { value: 'background', label: 'Background' },
  { value: 'emoji', label: 'Emoji' },
];

const PADDING = 12;
const PER_ROW = 6; // colours next to each other
const COLOR_SIZE = 42;
const TILE = 50;
const TILE_GAP = 8;

// Headphones, guitar, sax, mic, note, notes: first in the "All" tab, since
// this is a cover for music.
const MUSIC_IDS = ['1f3a7', '1f3b8', '1f3b7', '1f3a4', '1f3b5', '1f3b6'];

function iconsToShow(tab: IconTab): CoverIcon[] {
  if (tab !== 'All') return iconsForTab(tab);
  const isMusic = (icon: CoverIcon) => MUSIC_IDS.includes(icon.id);
  return [
    ...COVER_ICONS.filter(isMusic),
    ...COVER_ICONS.filter(icon => !isMusic(icon)),
  ];
}

// Splits a list into groups: chunk([a, b, c], 2) → [[a, b], [c]].
function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    groups.push(items.slice(i, i + size));
  }
  return groups;
}

// The small cover editor on the "New playlist" page: a panel with a switch
// between 12 background colours and the emoji. (The "Edit playlist" page is the
// big version, with every shade.)
export function CoverMaker({
  background,
  iconId,
  onBackground,
  onIcon,
}: Props) {
  const [tab, setTab] = useState<Tab>('background');
  const [iconTab, setIconTab] = useState<IconTab>('All');
  // The emoji lie in two rows that scroll sideways, so the list is made of
  // columns of two.
  const columns = useMemo(() => chunk(iconsToShow(iconTab), 2), [iconTab]);

  return (
    <View style={styles.panel}>
      <View style={styles.inset}>
        <PillSwitch
          options={TABS}
          selected={tab}
          onSelect={setTab}
          variant="accent"
        />
      </View>

      {tab === 'background' ? (
        <View style={[styles.inset, styles.colors]}>
          {chunk(QUICK_COLORS, PER_ROW).map((row, i) => (
            <View key={i} style={styles.colorRow}>
              {row.map(({ name, hex }) => {
                const selected = hex === background;
                return (
                  <Pressable
                    key={hex}
                    onPress={() => onBackground(hex)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={name}
                    // The picked colour gets a white ring around it.
                    style={[styles.ring, selected && styles.ringOn]}
                  >
                    <View style={[styles.color, { backgroundColor: hex }]} />
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : (
        <>
          <View style={styles.tabs}>
            <CategoryTabs
              categories={ICON_TABS}
              selected={iconTab}
              onSelect={setIconTab}
            />
          </View>
          <FlatList
            key={iconTab} // a new category starts at its first emoji again
            horizontal
            data={columns}
            keyExtractor={column => column[0].id}
            extraData={iconId} // redraw the tiles when another one is picked
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.icons}
            renderItem={({ item: column }) => (
              <View style={styles.column}>
                {column.map(icon => {
                  const selected = icon.id === iconId;
                  return (
                    <Pressable
                      key={icon.id}
                      onPress={() => onIcon(icon.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={icon.name}
                      style={[styles.tile, selected && styles.tileOn]}
                    >
                      <Image
                        source={icon.source}
                        style={styles.icon}
                        resizeMode="contain"
                      />
                    </Pressable>
                  );
                })}
              </View>
            )}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    paddingVertical: PADDING,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.border,
  },
  // Not on the panel itself: the emoji scroll all the way to its edges.
  inset: {
    paddingHorizontal: PADDING,
  },
  colors: {
    marginTop: 10,
    gap: 4,
  },
  colorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  ring: {
    padding: 3,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: (COLOR_SIZE + 10) / 2,
  },
  ringOn: {
    borderColor: '#FFFFFF',
  },
  color: {
    width: COLOR_SIZE,
    height: COLOR_SIZE,
    borderRadius: COLOR_SIZE / 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  tabs: {
    marginTop: 4,
    marginBottom: 6,
    paddingHorizontal: PADDING - 8,
  },
  icons: {
    paddingHorizontal: PADDING,
    gap: TILE_GAP,
  },
  column: {
    gap: TILE_GAP,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glass,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tileOn: {
    backgroundColor: colors.glassPurple,
    borderColor: colors.accentLight,
  },
  icon: {
    width: TILE * 0.68,
    height: TILE * 0.68,
  },
});
