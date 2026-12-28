import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ComponentProps,
  ComponentRef,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlaylistWithSongs } from '../api/library';
import { Avatar } from '../components/Avatar';
import { DownloadButton } from '../components/DownloadButton';
import { PlaylistCover, useCustomCover } from '../components/PlaylistCover';
import { PlaylistMenu } from '../components/PlaylistMenu';
import {
  PLAYLIST_ROW_HEIGHT,
  PlaylistSongRow,
} from '../components/PlaylistSongRow';
import { MenuAnchor, SongMenu } from '../components/SongMenu';
import { usePlaylist } from '../hooks/usePlaylist';
import { useTabBarSpace } from '../navigation/GlassTabBar';
import type { PlaylistsStackParamList } from '../navigation/PlaylistsStack';
import { usePlayerStore } from '../store/playerStore';
import { usePlaylistStore } from '../store/playlistStore';
import { useToastStore } from '../store/toastStore';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { behindWhite, shiftHex, withAlpha } from '../utils/color';
import { formatTotalTime } from '../utils/format';

type Props = NativeStackScreenProps<PlaylistsStackParamList, 'Playlist'>;
type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

// ─── Sizes ──────────────────────────────────────────────────────────────────
const BAR_HEIGHT = 76; // the top bar, below the status bar
const ROUND_BUTTON = 44; // the back and ⋮ buttons
const PLAY_SIZE = 52; // the big play button
const BAR_GAP = 10; // between the buttons on the right of the top bar
const SIDE = 20; // left/right padding
// The light at the top of the page if the cover has no colour of its own.
const DEFAULT_LIGHT = '#6A2BB0';

// The page for one playlist. It gets only the playlist id from navigation
// and loads the playlist itself.
export function PlaylistScreen({ route, navigation }: Props) {
  const { playlistId } = route.params;
  const { playlist: loaded, loading, error } = usePlaylist(playlistId);
  // The name and the public setting come from the list of playlists, so a
  // change shows here at once, without loading all the songs again.
  const listed = usePlaylistStore(state =>
    state.list.find(p => p.id === playlistId),
  );
  const playlist = useMemo(
    () =>
      loaded && listed
        ? { ...loaded, name: listed.name, isPublic: listed.isPublic }
        : loaded,
    [loaded, listed],
  );

  if (loading || !playlist) {
    return (
      <View style={styles.center}>
        {loading ? (
          <ActivityIndicator color={colors.accentLight} />
        ) : (
          <Text style={styles.message}>
            {error
              ? "Can't reach the Pi. Check your connection."
              : "This playlist couldn't be found."}
          </Text>
        )}
      </View>
    );
  }
  return (
    <PlaylistView
      playlist={playlist}
      onBack={navigation.goBack}
      onDeleted={() => {
        // Only if this page is still there: you may have gone back already.
        const { routes } = navigation.getState();
        if (routes.some(r => r.key === route.key)) navigation.goBack();
      }}
      onEditCover={() =>
        navigation.navigate('EditCover', { playlistId: playlist.id })
      }
    />
  );
}

function PlaylistView({
  playlist,
  onBack,
  onDeleted,
  onEditCover,
}: {
  playlist: PlaylistWithSongs;
  onBack: () => void;
  onDeleted: () => void;
  onEditCover: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tabBarSpace = useTabBarSpace();

  // The page is lit in the background colour of the cover, so it changes along
  // when you pick another one in the editor.
  const light = behindWhite(
    useCustomCover(playlist.id)?.background ?? DEFAULT_LIGHT,
  );

  // ── Player state ──
  const currentId = usePlayerStore(state => state.current?.id);
  const isPlaying = usePlayerStore(state => state.isPlaying);
  const sourceId = usePlayerStore(state => state.sourceId);
  const shuffle = usePlayerStore(state => state.shuffle);
  const togglePlay = usePlayerStore(state => state.togglePlay);
  const toggleShuffle = usePlayerStore(state => state.toggleShuffle);
  const playPlaylist = usePlayerStore(state => state.playPlaylist);
  // Plays this playlist, from one song or (without index) from the top;
  // with shuffle on, from a random song.
  const play = useCallback(
    (index?: number) => {
      playPlaylist(playlist.songs, playlist.id, index);
      usePlaylistStore.getState().countPlay(playlist.id); // for "Most used"
    },
    [playPlaylist, playlist],
  );
  // Only this playlist's button shows "pause", and only while it plays.
  const isThisPlaying = sourceId === playlist.id && isPlaying;

  // Pause while it plays. Play always starts the playlist from the top, like
  // the button on the Queue page; to carry on where you paused, there's the
  // Now Playing pill.
  const onPlayPress = () => (isThisPlaying ? togglePlay() : play());

  // useCallback keeps the same function between renders, so the memo'd
  // rows don't all re-render when something unrelated changes.
  const onSongPress = useCallback((index: number) => play(index), [play]);

  // ── Song menu (the ⋮ button) ──
  const [menu, setMenu] = useState<{ song: Song; anchor: MenuAnchor } | null>(
    null,
  );
  const onMorePress = useCallback(
    (song: Song, anchor: MenuAnchor) => setMenu({ song, anchor }),
    [],
  );

  const removeSong = (song: Song) => {
    usePlaylistStore.getState().setSong(playlist.id, song.id, false);
    // Also out of the round, if this playlist is playing.
    usePlayerStore.getState().leaveOut(song.id, playlist.id);
    useToastStore.getState().showToast({
      name: song.title,
      message: 'has been removed from',
      target: playlist.name,
    });
  };

  // ── The playlist's own menu (the ⋮ in the top bar) ──
  const kebab = useRef<ComponentRef<typeof View>>(null);
  const [ownMenu, setOwnMenu] = useState<MenuAnchor | null>(null);
  const openOwnMenu = () =>
    kebab.current?.measureInWindow((x, y, w, height) =>
      setOwnMenu({ x, y, width: w, height }),
    );

  // ── Layout numbers the animations need ──
  const barBottom = insets.top + BAR_HEIGHT; // where the top bar ends
  const coverSize = Math.min(width * 0.6, 260);
  const coverTop = insets.top + 56; // just below the back button
  const titleTop = coverTop + coverSize + 24; // where the big title starts
  // Where the play button sits in the action row (measured after layout).
  const [playTop, setPlayTop] = useState<number | null>(null);
  // Where it sticks: vertically centred in the top bar.
  const playStickyTop = insets.top + (BAR_HEIGHT - PLAY_SIZE) / 2;

  // ── Scrolling ──
  // scrollY follows the list's scroll position. Animated.event copies it on
  // the native side (useNativeDriver), so all the effects below run
  // smoothly without waiting for JavaScript.
  const scrollY = useRef(new Animated.Value(0)).current;
  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: true },
  );

  // Each "interpolate" maps a scroll range to a value range. With
  // extrapolate 'clamp' it stops changing outside that range.
  const range = (
    input: [number, number],
    output: [number, number] | [string, string],
  ) =>
    scrollY.interpolate({
      inputRange: input,
      outputRange: output as number[],
      extrapolate: 'clamp',
    });

  const coverEnd = coverSize; // the cover is gone after this much scrolling
  const coverStyle = {
    // Fades out a little after it starts shrinking, gone before it's tiny.
    opacity: range([coverEnd * 0.1, coverEnd * 0.85], [1, 0]),
    transform: [
      // Moving down exactly as fast as the page scrolls up pins the cover
      // in place, like Spotify: the page slides up over it while it shrinks.
      { translateY: range([0, coverEnd], [0, coverEnd]) },
      // Shrinks to half its size, around its own centre.
      { scale: range([0, coverEnd], [1, 0.5]) },
    ],
  };
  // The bar's background fades in as the big title reaches it…
  const barBackgroundOpacity = range(
    [titleTop - barBottom - 70, titleTop - barBottom - 10],
    [0, 1],
  );
  // …and the small title follows just after, sliding up a little.
  const barTitleOpacity = range(
    [titleTop - barBottom, titleTop - barBottom + 40],
    [0, 1],
  );
  const barTitleShift = range(
    [titleTop - barBottom, titleTop - barBottom + 40],
    [10, 0],
  );
  // The back button's round background isn't needed on the solid bar.
  const roundBackgroundOpacity = range(
    [titleTop - barBottom - 70, titleTop - barBottom - 10],
    [1, 0],
  );
  // The play button scrolls with the page until it reaches the top bar,
  // then stays there: it moves up exactly as much as the page, but no more.
  const playTravel = playTop === null ? 0 : playTop - playStickyTop;
  const playTranslate = range([0, Math.max(1, playTravel)], [0, -playTravel]);

  // Just before it gets there it moves aside, to the left of the ⋮ button.
  const aside = playlist.editable ? ROUND_BUTTON + BAR_GAP : 0;
  const playAside = range(
    [Math.max(0, playTravel - 110), Math.max(1, playTravel - 50)],
    [0, -aside],
  );

  const header = (
    <View>
      {/* A light from above in the cover's colour; it scrolls away with the
          page. */}
      <LinearGradient
        colors={[
          light,
          withAlpha(shiftHex(light, -0.4), 0.6),
          withAlpha(colors.background, 0),
        ]}
        locations={[0, 0.5, 1]}
        style={[styles.glow, { height: titleTop + 220 }]}
      />

      <View style={{ height: coverTop }} />
      <Animated.View style={[styles.coverWrap, coverStyle]}>
        <View style={styles.coverShadow}>
          <PlaylistCover playlist={playlist} size={coverSize} radius={28} />
          {/* A small pen in the corner: opens the editor (name and cover). */}
          <Pressable
            onPress={onEditCover}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Edit playlist"
            style={({ pressed }) => [
              styles.editCover,
              pressed && styles.pressed,
            ]}
          >
            <MaterialCommunityIcons
              name="pencil"
              size={18}
              color={colors.textPrimary}
            />
          </Pressable>
        </View>
      </Animated.View>

      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>
          {playlist.name}
        </Text>
        <View style={styles.meta}>
          <Avatar name={playlist.owner} size={24} />
          <Text style={styles.metaText} numberOfLines={1}>
            {playlist.owner} · {playlist.songCount}{' '}
            {playlist.songCount === 1 ? 'song' : 'songs'} ·{' '}
            {formatTotalTime(playlist.duration)}
          </Text>
        </View>
      </View>

      {/* Actions. The play button isn't drawn here: an empty space keeps
          its spot, and the real button floats above (so it can stick). */}
      <View
        style={styles.actions}
        onLayout={e =>
          setPlayTop(
            e.nativeEvent.layout.y +
              (e.nativeEvent.layout.height - PLAY_SIZE) / 2,
          )
        }
      >
        <DownloadButton playlist={playlist} />
        <ActionIcon icon="plus-circle-outline" label="Add to library" />
        <View style={styles.flex} />
        <Pressable
          onPress={toggleShuffle}
          hitSlop={8}
          accessibilityRole="switch"
          accessibilityState={{ checked: shuffle }}
          accessibilityLabel="Shuffle"
          style={styles.shuffle}
        >
          <MaterialCommunityIcons
            name="shuffle-variant"
            size={28}
            color={shuffle ? colors.accentPink : colors.textSecondary}
          />
          {/* A small dot under the icon when shuffle is on, like Spotify. */}
          <View style={[styles.shuffleDot, !shuffle && styles.hidden]} />
        </Pressable>
        <View style={{ width: PLAY_SIZE, height: PLAY_SIZE }} />
      </View>
    </View>
  );

  // On Android a BlurView can only blur what's inside a BlurTargetView, and
  // must sit outside it. So the list gets its own target, and the top bar
  // (which is outside it) blurs that.
  const listTarget = useRef<ComponentRef<typeof View>>(null);

  return (
    <View style={styles.screen}>
      <BlurTargetView ref={listTarget} style={styles.listTarget}>
        <Animated.FlatList
          data={playlist.songs}
          keyExtractor={(song, index) => `${song.id}-${index}`}
          renderItem={({ item, index }) => (
            <PlaylistSongRow
              song={item}
              index={index}
              isCurrent={sourceId === playlist.id && item.id === currentId}
              isPlaying={isThisPlaying}
              onPress={onSongPress}
              onMorePress={onMorePress}
            />
          )}
          getItemLayout={(_, index) => ({
            length: PLAYLIST_ROW_HEIGHT,
            offset: PLAYLIST_ROW_HEIGHT * index,
            index,
          })}
          ListHeaderComponent={header}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingBottom: tabBarSpace }}
          showsVerticalScrollIndicator={false}
        />
      </BlurTargetView>

      {/* ── The top bar, drawn over the list ── */}
      <View
        style={[styles.bar, { paddingTop: insets.top, height: barBottom }]}
        pointerEvents="box-none"
      >
        {/* Frosted glass: the list blurred behind, a tint in the same
            colour as the light on top. */}
        <Animated.View
          style={[styles.barBackground, { opacity: barBackgroundOpacity }]}
        >
          <BlurView
            style={StyleSheet.absoluteFill}
            tint="dark"
            intensity={50}
            blurMethod="dimezisBlurView"
            blurTarget={listTarget}
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              // Mostly solid, with a little of the blurred list showing.
              { backgroundColor: withAlpha(shiftHex(light, -0.4), 0.85) },
            ]}
          />
        </Animated.View>
        <Pressable
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.roundButton}
        >
          <Animated.View
            style={[
              styles.roundBackground,
              { opacity: roundBackgroundOpacity },
            ]}
          />
          <MaterialCommunityIcons
            name="chevron-left"
            size={30}
            color={colors.textPrimary}
          />
        </Pressable>

        {/* Small cover + name, fading in once the big title has scrolled away. */}
        <Animated.View
          style={[
            styles.barTitle,
            {
              opacity: barTitleOpacity,
              transform: [{ translateY: barTitleShift }],
            },
          ]}
          pointerEvents="none"
        >
          <PlaylistCover playlist={playlist} size={40} radius={10} />
          <View style={styles.barTitleText}>
            <Text style={styles.barName} numberOfLines={1}>
              {playlist.name}
            </Text>
            <Text style={styles.barCount}>{playlist.songCount} songs</Text>
          </View>
        </Animated.View>

        {/* ⋮ stays in the corner while you scroll. Playlists you can't change
            (someone else's, smart ones) don't have it. */}
        {playlist.editable && (
          <Pressable
            ref={kebab}
            onPress={openOwnMenu}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Playlist options"
            style={({ pressed }) => [
              styles.roundButton,
              styles.kebab,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.roundBackground} />
            <MaterialCommunityIcons
              name="dots-vertical"
              size={24}
              color={colors.textPrimary}
            />
          </Pressable>
        )}
      </View>

      {/* ── The play button: scrolls with the page, then sticks to the bar ── */}
      {playTop !== null && (
        <Animated.View
          style={[
            styles.playWrap,
            {
              top: playTop,
              transform: [
                { translateY: playTranslate },
                { translateX: playAside },
              ],
            },
          ]}
        >
          <Pressable
            onPress={onPlayPress}
            accessibilityRole="button"
            accessibilityLabel={isThisPlaying ? 'Pause' : 'Play'}
            style={({ pressed }) => [
              styles.play,
              pressed && styles.playPressed,
            ]}
          >
            <LinearGradient
              colors={[colors.accentLight, colors.accent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <MaterialCommunityIcons
              name={isThisPlaying ? 'pause' : 'play'}
              size={30}
              color="#FFFFFF"
            />
          </Pressable>
        </Animated.View>
      )}

      <SongMenu
        song={menu?.song ?? null}
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
        onRemove={playlist.editable ? removeSong : undefined}
        playlist={playlist}
      />
      <PlaylistMenu
        playlist={playlist}
        anchor={ownMenu}
        onClose={() => setOwnMenu(null)}
        onDeleted={onDeleted}
      />
    </View>
  );
}

// A plain icon button in the action row. It doesn't do anything yet.
function ActionIcon({ icon, label }: { icon: IconName; label: string }) {
  return (
    <Pressable
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.actionIcon, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={28}
        color={colors.textSecondary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    color: colors.textSecondary,
    fontSize: 15,
  },
  flex: {
    flex: 1,
  },
  hidden: {
    opacity: 0,
  },
  pressed: {
    opacity: 0.6,
  },
  glow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  coverWrap: {
    alignItems: 'center',
  },
  editCover: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    // See-through dark glass, so it's visible on any cover without
    // drawing too much attention.
    backgroundColor: 'rgba(11, 7, 20, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  coverShadow: {
    borderRadius: 28,
    elevation: 18,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 },
  },
  info: {
    paddingHorizontal: SIDE,
    marginTop: 24,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  metaText: {
    flexShrink: 1,
    color: colors.textSecondary,
    fontSize: 15,
    marginLeft: 8,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SIDE,
    paddingTop: 14,
    paddingBottom: 18,
  },
  actionIcon: {
    marginRight: 20,
  },
  shuffle: {
    alignItems: 'center',
    marginRight: 18,
    paddingTop: 6, // balances the dot below, so the icon stays centred
  },
  shuffleDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 2,
    backgroundColor: colors.accentPink,
  },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  listTarget: {
    flex: 1,
    // The blur copies what's drawn inside the target, so it needs its own
    // background (otherwise empty areas blur to nothing).
    backgroundColor: colors.background,
  },
  barBackground: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(196, 181, 253, 0.35)',
  },
  roundButton: {
    width: ROUND_BUTTON,
    height: ROUND_BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kebab: {
    marginLeft: BAR_GAP,
  },
  roundBackground: {
    ...StyleSheet.absoluteFill,
    borderRadius: ROUND_BUTTON / 2,
    backgroundColor: 'rgba(11, 7, 20, 0.35)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  barTitle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 6,
    marginRight: PLAY_SIZE + 14, // keep clear of the play button
  },
  barTitleText: {
    flex: 1,
    marginLeft: 12,
  },
  barName: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  barCount: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  playWrap: {
    position: 'absolute',
    right: SIDE - 4,
  },
  play: {
    width: PLAY_SIZE,
    height: PLAY_SIZE,
    borderRadius: PLAY_SIZE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: colors.accent,
    shadowOpacity: 0.6,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  playPressed: {
    transform: [{ scale: 0.94 }],
  },
});
