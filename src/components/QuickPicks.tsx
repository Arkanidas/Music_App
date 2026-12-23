import { useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { playSong } from '../player/mainQueue';
import { useRecommendationsStore } from '../store/recommendationsStore';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { MenuAnchor, SongMenu } from './SongMenu';
import { SongRow } from './SongRow';

type Props = {
  songs: Song[]; // the recommended songs, best match first
};

const SONGS_PER_PAGE = 4;
const MAX_PAGES = 3;
// How much of the next page shows on the right edge. The visible edge
// tells the user they can swipe sideways for more.
const PEEK = 48;
// Space on the left, so the rows line up with the "Quick picks" heading.
const SIDE_PADDING = 16;

// Splits [a, b, c, d, e, f] into pages of 4: [[a, b, c, d], [e, f]],
// keeping at most MAX_PAGES pages.
function toPages(songs: Song[]): Song[][] {
  const pages: Song[][] = [];
  for (
    let i = 0;
    i < songs.length && pages.length < MAX_PAGES;
    i += SONGS_PER_PAGE
  ) {
    pages.push(songs.slice(i, i + SONGS_PER_PAGE));
  }
  return pages;
}

export function QuickPicks({ songs }: Props) {
  // The screen width, which updates when the phone is rotated.
  const { width } = useWindowDimensions();
  // Each page is a bit narrower than the screen, so the next page peeks in.
  const pageWidth = width - PEEK;

  // Leave out songs the user chose "Don't recommend this" for.
  const hiddenSongIds = useRecommendationsStore(state => state.hiddenSongIds);
  const shown = songs.filter(song => !hiddenSongIds.includes(song.id));
  const pages = toPages(shown);

  // The song whose ⋯ menu is open, and where its ⋯ button is (null = closed).
  const [menu, setMenu] = useState<{ song: Song; anchor: MenuAnchor } | null>(
    null,
  );

  // Nothing to recommend yet (e.g. a new user): hide the whole section.
  if (pages.length === 0) {
    return null;
  }

  return (
    <View>
      <Text style={styles.heading}>Quick picks</Text>

      {/* FlatList renders a list. `horizontal` lays the pages out side by side.
          Each item here is one page (a column of 4 songs), not one song. */}
      <FlatList
        data={pages}
        horizontal
        // React needs a unique key per item. Page position works here.
        keyExtractor={(_, index) => `page-${index}`}
        showsHorizontalScrollIndicator={false}
        // Stop scrolling exactly at the start of a page, never halfway.
        snapToInterval={pageWidth}
        decelerationRate="fast"
        // An empty strip after the last page, as wide as the peek. Without it
        // the list can't scroll far enough to snap the last page into place.
        ListFooterComponent={<View style={{ width: PEEK }} />}
        renderItem={({ item: page }) => (
          <View style={[styles.page, { width: pageWidth }]}>
            {page.map(song => (
              <SongRow
                key={song.id}
                song={song}
                // Plays it, then more from its album and artist.
                onPress={() => playSong(song)}
                onMorePress={(pressedSong, anchor) =>
                  setMenu({ song: pressedSong, anchor })
                }
              />
            ))}
          </View>
        )}
      />

      <SongMenu
        song={menu?.song ?? null}
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
        canHide
      />
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
    paddingHorizontal: SIDE_PADDING,
  },
  page: {
    paddingLeft: SIDE_PADDING,
  },
});
