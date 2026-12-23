import { useHeaderHeight } from '@react-navigation/elements';
import { FlatList, StyleSheet, useWindowDimensions } from 'react-native';
import { useTabBarSpace } from '../navigation/GlassTabBar';
import { CardItem, MediaCard } from './MediaCard';

type Props = {
  items: CardItem[];
  onPress: (item: CardItem, index: number) => void;
};

const COLUMNS = 2;
const SIDE_PADDING = 16;
const GAP = 16; // space between the two columns

// A full-page 2-column grid of cards. Used by the "See all" pages.
export function CardGrid({ items, onPress }: Props) {
  const { width } = useWindowDimensions();
  // The page's header floats over the content, and so does the tab bar.
  // These give how much space to leave at the top and bottom.
  const headerHeight = useHeaderHeight();
  const tabBarSpace = useTabBarSpace();
  // Screen width, minus the padding on both sides and the gap between
  // columns, shared by the columns. This makes the covers fill the width.
  const cardWidth = (width - SIDE_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

  return (
    <FlatList
      data={items}
      keyExtractor={item => item.id}
      // numColumns turns the list into a grid: items fill each row left to right.
      numColumns={COLUMNS}
      columnWrapperStyle={styles.row} // style of each row of the grid
      contentContainerStyle={[
        styles.content,
        { paddingTop: headerHeight + 8, paddingBottom: tabBarSpace },
      ]}
      renderItem={({ item, index }) => (
        <MediaCard
          item={item}
          width={cardWidth}
          onPress={() => onPress(item, index)}
          linkArtist
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SIDE_PADDING,
  },
  row: {
    gap: GAP, // space between the cards in a row
    marginBottom: 20, // space between rows
  },
});
