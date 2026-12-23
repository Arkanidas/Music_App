import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentRef, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SearchItem, SearchKind } from '../api/search';
import { CoverImage } from '../components/CoverImage';
import { ArtistLink } from '../components/ArtistLink';
import { MenuAnchor, SongMenu } from '../components/SongMenu';
import { usePlayAlbum } from '../hooks/usePlayAlbum';
import { useOpenArtist } from '../hooks/useOpenArtist';
import { useSearch } from '../hooks/useSearch';
import type { TabParamList } from '../navigation/BottomTabs';
import { usePillSpace } from '../navigation/GlassTabBar';
import type { HomeStackParamList } from '../navigation/HomeStack';
import { playSong } from '../player/mainQueue';
import { useRecentSearchesStore } from '../store/recentSearchesStore';
import { colors } from '../theme/colors';
import { Song } from '../types/music';

type Props = NativeStackScreenProps<HomeStackParamList, 'Search'>;

// The filter chips above the results. "all" shows every kind.
type Filter = 'all' | SearchKind;
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'song', label: 'Songs' },
  { value: 'artist', label: 'Artists' },
  { value: 'album', label: 'Albums' },
  { value: 'playlist', label: 'Playlists' },
];

// The word before the subtitle: "Song · Luna Okafor".
const KIND_LABEL: Record<SearchKind, string> = {
  artist: 'Artist',
  song: 'Song',
  album: 'Album',
  playlist: 'Playlist',
};

const SIDE = 16;

// The search page, opened from the search field on Home. With an empty
// field it lists recent searches; while typing it shows live results,
// which the chips can narrow down to one kind.
export function SearchScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const pillSpace = usePillSpace();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const { results, loading } = useSearch(query);
  const openArtist = useOpenArtist();
  const shown =
    filter === 'all' ? results : results.filter(item => item.kind === filter);

  const recent = useRecentSearchesStore(state => state.items);
  const addRecent = useRecentSearchesStore(state => state.add);
  const removeRecent = useRecentSearchesStore(state => state.remove);
  const clearRecent = useRecentSearchesStore(state => state.clear);
  const playAlbum = usePlayAlbum();

  // The song whose ⋮ menu is open, and where its button is.
  const [menu, setMenu] = useState<{ song: Song; anchor: MenuAnchor } | null>(
    null,
  );

  // Tapping a result: remember it, then open it. Songs and albums start
  // playing (albums have no page yet), artists open their page, and
  // playlists open on the Playlists tab.
  const open = (item: SearchItem) => {
    addRecent(item);
    Keyboard.dismiss();
    if (item.kind === 'song' && item.song) {
      playSong(item.song);
    } else if (item.kind === 'album') {
      playAlbum(item);
    } else if (item.kind === 'artist') {
      openArtist(item.id);
    } else if (item.kind === 'playlist') {
      // Home and Playlists are separate tabs, so this goes through the tab
      // navigator (getParent). initial: false keeps the library page under
      // the playlist, so its back button goes to the library.
      navigation
        .getParent<BottomTabNavigationProp<TabParamList>>()
        ?.navigate('Playlists', {
          screen: 'Playlist',
          params: { playlistId: item.id },
          initial: false,
        });
    }
  };

  return (
    <View style={styles.screen}>
      {/* A soft purple light in the top-left corner. */}
      <LinearGradient
        colors={['rgba(124, 58, 237, 0.30)', 'rgba(124, 58, 237, 0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.7, y: 0.35 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* ── Back button + search field ── */}
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <Pressable
          onPress={navigation.goBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.back}
        >
          <MaterialCommunityIcons
            name="chevron-left"
            size={32}
            color={colors.textPrimary}
          />
        </Pressable>
        <View style={styles.searchBox}>
          <MaterialCommunityIcons
            name="magnify"
            size={24}
            color={colors.accentLight}
          />
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder="What do you want to hear?"
            placeholderTextColor={colors.searchPlaceholder}
            autoFocus // the keyboard opens as soon as the page does
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            selectionColor={colors.accent}
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <MaterialCommunityIcons
                name="close"
                size={24}
                color={colors.textPrimary}
              />
            </Pressable>
          )}
        </View>
      </View>

      {query.trim() === '' ? (
        // ── Nothing typed: recent searches ──
        <ScrollView
          contentContainerStyle={[
            styles.list,
            { paddingBottom: pillSpace + 8 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag" // scrolling hides the keyboard
        >
          {recent.length > 0 ? (
            <>
              <Text style={styles.heading}>Recent searches</Text>
              {recent.map(item => (
                <SearchRow
                  key={`${item.kind}-${item.id}`}
                  item={item}
                  onPress={() => open(item)}
                  action="remove"
                  onAction={() => removeRecent(item)}
                />
              ))}
              <Pressable
                onPress={clearRecent}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.clearAll,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.clearAllText}>Clear recent searches</Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.empty}>
              Search for songs, artists, albums and playlists.
            </Text>
          )}
        </ScrollView>
      ) : (
        // ── Typing: filter chips + results ──
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.chipRow}
            contentContainerStyle={styles.chips}
          >
            {FILTERS.map(option => (
              <Chip
                key={option.value}
                label={option.label}
                active={filter === option.value}
                onPress={() => setFilter(option.value)}
              />
            ))}
          </ScrollView>
          <FlatList
            data={shown}
            keyExtractor={item => `${item.kind}-${item.id}`}
            contentContainerStyle={[
              styles.list,
              { paddingBottom: pillSpace + 8 },
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            renderItem={({ item }) => (
              <SearchRow
                item={item}
                onPress={() => open(item)}
                // Songs have a ⋮ menu (play next, add to queue, …).
                action={item.kind === 'song' ? 'menu' : 'none'}
                onAction={anchor =>
                  item.song && anchor && setMenu({ song: item.song, anchor })
                }
              />
            )}
            // While the search is still running, show nothing instead.
            ListEmptyComponent={
              loading ? undefined : (
                <Text style={styles.empty}>
                  No results for “{query.trim()}”
                </Text>
              )
            }
          />
        </>
      )}

      <SongMenu
        song={menu?.song ?? null}
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
      />
    </View>
  );
}

// ─── One filter chip ───────────────────────────────────────────────────────
function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.chip, active && styles.chipActive]}
    >
      {active && (
        <LinearGradient
          colors={[colors.accent, '#8B3DF0']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.chipFill]}
        />
      )}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

// ─── One result / recent search ───────────────────────────────────────────
// Cover (round for artists), title, "Kind · subtitle", and on the right an
// ✕ (remove from recent searches) or a ⋮ (song menu).
function SearchRow({
  item,
  onPress,
  action,
  onAction,
}: {
  item: SearchItem;
  onPress: () => void;
  action: 'remove' | 'menu' | 'none';
  onAction: (anchor?: MenuAnchor) => void;
}) {
  const buttonRef = useRef<ComponentRef<typeof Pressable>>(null);
  // "Song · Luna Okafor": the artist's name opens their page.
  const subtitle =
    item.subtitle && item.artistId ? (
      <>
        {KIND_LABEL[item.kind]} ·{' '}
        <ArtistLink artistId={item.artistId} name={item.subtitle} nested />
      </>
    ) : item.subtitle ? (
      `${KIND_LABEL[item.kind]} · ${item.subtitle}`
    ) : (
      KIND_LABEL[item.kind]
    );
  const isArtist = item.kind === 'artist';

  // The ⋮ menu opens next to its button, so measure where the button is.
  const pressAction = () => {
    if (action === 'menu') {
      buttonRef.current?.measureInWindow((x, y, width, height) =>
        onAction({ x, y, width, height }),
      );
    } else {
      onAction();
    }
  };

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <CoverImage
        source={item.coverArt}
        size={56}
        radius={isArtist ? 28 : 12}
      />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.rowSubtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {action !== 'none' && (
        <Pressable
          ref={buttonRef}
          onPress={pressAction}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={
            action === 'remove' ? `Remove ${item.title}` : 'More options'
          }
          style={styles.rowAction}
        >
          <MaterialCommunityIcons
            name={action === 'remove' ? 'close' : 'dots-vertical'}
            size={22}
            color={colors.textSecondary}
          />
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  pressed: {
    opacity: 0.7,
  },

  // Top bar
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SIDE,
    paddingBottom: 12,
  },
  back: {
    marginLeft: -6,
    marginRight: 6,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 26,
    paddingHorizontal: 16,
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.35)',
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 17,
    paddingVertical: 0, // Android adds padding by default
  },

  // Filter chips
  chipRow: {
    // A ScrollView stretches by default; this one should be exactly as tall
    // as its chips. flexShrink: 0 stops the results list below from
    // squeezing it (which cut off the bottom of the chips).
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 6,
  },
  chips: {
    paddingHorizontal: SIDE,
    paddingVertical: 4,
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    // minHeight instead of a fixed height: with a larger text size in the
    // phone's settings, the chip grows instead of cutting off its label.
    minHeight: 38,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 18,
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    borderColor: 'transparent',
  },
  chipFill: {
    borderRadius: 18,
  },
  chipText: {
    color: colors.accentLight,
    fontSize: 15,
    fontWeight: '700',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },

  // Lists
  list: {
    paddingHorizontal: SIDE,
    paddingTop: 8,
  },
  heading: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 8,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },
  rowText: {
    flex: 1,
    marginLeft: 14,
  },
  rowTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  rowSubtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 3,
  },
  rowAction: {
    padding: 8,
    marginRight: -8,
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 40,
  },
  clearAll: {
    alignSelf: 'center',
    marginTop: 20,
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 22,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  clearAllText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
