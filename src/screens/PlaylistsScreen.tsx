import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentRef, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlaylistRow, PlaylistTile } from '../components/PlaylistItems';
import { SortMenu, SortOption } from '../components/SortMenu';
import { useAddToPlaylist } from '../hooks/useAddToPlaylist';
import { useTabBarSpace } from '../navigation/GlassTabBar';
import type { PlaylistsStackParamList } from '../navigation/PlaylistsStack';
import { usePlayerStore } from '../store/playerStore';
import { usePlaylists } from '../store/playlistStore';
import { colors } from '../theme/colors';
import { Playlist } from '../types/music';

type ViewMode = 'list' | 'grid';
type SortMode = 'recent' | 'alphabetical' | 'mostUsed';

// The choices in the filter menu, in the order they are shown.
const SORT_OPTIONS: SortOption<SortMode>[] = [
  { value: 'recent', label: 'Recent', icon: 'clock-outline' },
  {
    value: 'alphabetical',
    label: 'Alphabetical',
    icon: 'sort-alphabetical-ascending',
  },
  { value: 'mostUsed', label: 'Most used', icon: 'fire' },
];

// How each mode compares two playlists. sort() puts `a` first when the
// result is negative, and `b` first when it is positive.
const COMPARE: Record<SortMode, (a: Playlist, b: Playlist) => number> = {
  // Newest date first. ISO dates sort correctly as plain text.
  recent: (a, b) => b.changed.localeCompare(a.changed),
  // A → Z. localeCompare also handles letters like å, ä, ö correctly.
  alphabetical: (a, b) => a.name.localeCompare(b.name),
  // Most plays first.
  mostUsed: (a, b) => b.playCount - a.playCount,
};

// Pinned playlists always come first; within each group, the chosen mode decides.
function sortPlaylists(playlists: Playlist[], mode: SortMode): Playlist[] {
  // [...array] makes a copy, because sort() changes the array it is called on.
  return [...playlists].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || COMPARE[mode](a, b),
  );
}

const SIDE_PADDING = 16;
const GRID_COLUMNS = 3;
const GRID_GAP = 12;

// The Playlists tab, styled like Spotify's "Your Library":
// heading + the add button, a toolbar (filter, list/grid switch), then the playlists.
export function PlaylistsScreen() {
  const insets = useSafeAreaInsets();
  // Typed navigation: TypeScript checks that 'Playlist' gets a playlistId.
  const navigation =
    useNavigation<NativeStackNavigationProp<PlaylistsStackParamList>>();
  // Open a playlist's page. Only the id is passed; the page loads the rest.
  const openPlaylist = (playlist: Playlist) =>
    navigation.navigate('Playlist', { playlistId: playlist.id });
  const tabBarSpace = useTabBarSpace();
  const { width } = useWindowDimensions();

  // Which layout is shown. Tapping the switch flips it.
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const isGrid = viewMode === 'grid';

  // The active sort mode ('recent' at start) and whether the menu is open.
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [menuOpen, setMenuOpen] = useState(false);
  const sortLabel = SORT_OPTIONS.find(o => o.value === sortMode)?.label;

  // useMemo only re-sorts when the sort mode or a playlist changes, not on every render
  // (for example when the menu opens or closes).
  const allPlaylists = usePlaylists();
  const playlists = useMemo(
    () => sortPlaylists(allPlaylists, sortMode),
    [allPlaylists, sortMode],
  );

  const chooseSort = (mode: SortMode) => {
    setSortMode(mode);
    setMenuOpen(false);
  };

  // Width of one grid tile: screen width minus side padding and the two gaps,
  // shared by 3 columns.
  const tileWidth =
    (width - SIDE_PADDING * 2 - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      {/* Heading on the left, + on the right. */}
      <View style={styles.header}>
        <Text style={styles.title}>Your library</Text>
        <AddButton />
      </View>

      {/* Toolbar: filter + current mode on the left, list/grid switch on the
          right. zIndex keeps it (and the menu inside it) above the list. */}
      <View style={styles.toolbar}>
        <Pressable
          onPress={() => setMenuOpen(open => !open)}
          accessibilityRole="button"
          accessibilityLabel={`Sort playlists, currently ${sortLabel}`}
          hitSlop={8}
          style={({ pressed }) => [
            styles.filterButton,
            pressed && styles.pressed,
          ]}
        >
          <MaterialCommunityIcons
            name="tune-variant"
            size={22}
            color={menuOpen ? colors.accentLight : colors.textPrimary}
          />
          <Text style={styles.filterLabel}>{sortLabel}</Text>
        </Pressable>

        <IconButton
          // Show the layout you'd switch TO: a grid icon while in list view,
          // a list icon while in grid view.
          icon={isGrid ? 'format-list-bulleted' : 'view-grid-outline'}
          label={isGrid ? 'Show as list' : 'Show as grid'}
          onPress={() => setViewMode(isGrid ? 'list' : 'grid')}
        />

        {/* The menu floats beside the filter icon, over the list. */}
        <SortMenu
          visible={menuOpen}
          options={SORT_OPTIONS}
          selected={sortMode}
          onSelect={chooseSort}
          style={styles.menuPosition}
        />
      </View>

      <FlatList
        // FlatList can't change numColumns while it's on screen. A new `key`
        // makes React throw the old list away and build a fresh one.
        key={viewMode}
        data={playlists}
        keyExtractor={playlist => playlist.id}
        numColumns={isGrid ? GRID_COLUMNS : 1}
        // columnWrapperStyle is only allowed when there is more than one column.
        columnWrapperStyle={isGrid ? styles.gridRow : undefined}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: tabBarSpace },
        ]}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) =>
          isGrid ? (
            <PlaylistTile
              playlist={item}
              width={tileWidth}
              onPress={openPlaylist}
            />
          ) : (
            <PlaylistRow playlist={item} onPress={openPlaylist} />
          )
        }
      />

      {/* While the menu is open, an invisible layer over the list closes it
          when you tap anywhere else. */}
      {menuOpen && (
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={() => setMenuOpen(false)}
          accessibilityLabel="Close sort menu"
        />
      )}
    </View>
  );
}

// The round + at the top right: adds the song that's playing to playlists.
// The "Add to playlist" page grows out of it, like the player grows out of
// the Now Playing pill.
function AddButton() {
  const button = useRef<ComponentRef<typeof View>>(null);
  const addToPlaylist = useAddToPlaylist();
  const open = () =>
    button.current?.measureInWindow((x, y, w, h) =>
      addToPlaylist(usePlayerStore.getState().current, {
        x,
        y,
        width: w,
        height: h,
      }),
    );
  return (
    <Pressable
      ref={button}
      onPress={open}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Add the current song to a playlist"
      style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
    >
      {/* The same purple the page starts with as it grows. */}
      <LinearGradient
        colors={['#7C3AED', '#3C186E']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <MaterialCommunityIcons
        name="plus"
        size={26}
        color={colors.textPrimary}
      />
    </Pressable>
  );
}

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

// A plain icon button. `label` is read out by screen readers.
function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={22}
        color={colors.textPrimary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, // no background: the purple gradient behind the tab shows
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIDE_PADDING,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIDE_PADDING,
    marginTop: 16,
    marginBottom: 8,
    zIndex: 2, // above the backdrop, so the filter button can close the menu
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
  },
  filterLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuPosition: {
    // Right beside the filter icon: 16 (padding) + 22 (icon) + a small gap.
    position: 'absolute',
    left: SIDE_PADDING + 30,
    top: 4,
  },
  backdrop: {
    zIndex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  listContent: {
    paddingHorizontal: SIDE_PADDING,
    paddingTop: 4,
  },
  gridRow: {
    gap: GRID_GAP, // space between tiles in a row
    marginBottom: 18, // space between rows
  },
});
