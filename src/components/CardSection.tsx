import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { CardItem, MediaCard } from './MediaCard';

type Props = {
  title: string; // the heading, e.g. "Recently played"
  items: CardItem[];
  maxItems: number; // how many cards the row shows at most
  onPress: (item: CardItem, index: number) => void; // tapping a card
  onSeeAll: () => void; // what "See all" does (usually opens a grid page)
};

const CARD_WIDTH = 140;
const CARD_GAP = 14;
const SIDE_PADDING = 16;

// A Home section: heading and "See all" on top, a row of cards you can
// scroll sideways below. "Recently played" and "Just released" both use it,
// with different titles, items and limits.
export function CardSection({
  title,
  items,
  maxItems,
  onPress,
  onSeeAll,
}: Props) {
  if (items.length === 0) {
    return null; // nothing to show: hide the whole section
  }

  return (
    <View>
      {/* Heading on the left, "See all" on the right.
          justifyContent: 'space-between' pushes them to opposite ends. */}
      <View style={styles.header}>
        <Text style={styles.heading}>{title}</Text>
        <Pressable onPress={onSeeAll} hitSlop={10}>
          {({ pressed }) => (
            <Text style={[styles.seeAll, pressed && styles.seeAllPressed]}>
              See all
            </Text>
          )}
        </Pressable>
      </View>

      {/* A plain horizontal list. No paging here: it scrolls freely, like Spotify. */}
      <FlatList
        data={items.slice(0, maxItems)}
        horizontal
        keyExtractor={item => item.id}
        showsHorizontalScrollIndicator={false}
        // Padding at both ends, so the first and last card don't touch the edges.
        contentContainerStyle={styles.list}
        // A gap between cards (not before the first one).
        ItemSeparatorComponent={Gap}
        renderItem={({ item, index }) => (
          <MediaCard
            item={item}
            width={CARD_WIDTH}
            onPress={() => onPress(item, index)}
          />
        )}
      />
    </View>
  );
}

function Gap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIDE_PADDING,
    marginBottom: 12,
  },
  heading: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  seeAll: {
    color: colors.accentLight,
    fontSize: 14,
    fontWeight: '600',
  },
  seeAllPressed: {
    color: colors.textPrimary,
  },
  list: {
    paddingHorizontal: SIDE_PADDING,
  },
  gap: {
    width: CARD_GAP,
  },
});
