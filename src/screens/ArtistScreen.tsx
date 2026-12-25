import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  StackActions,
  useNavigation,
  useRoute,
  RouteProp,
} from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArtistInfo,
  ArtistPage,
  fetchArtistInfo,
  fetchArtistPage,
  POPULAR_COUNT,
  Release,
  withPlay,
} from '../api/artists';
import { coverUrl } from '../api/subsonic';
import { CoverImage } from '../components/CoverImage';
import { MenuAnchor, SongMenu } from '../components/SongMenu';
import { SortMenu, SortOption } from '../components/SortMenu';
import { playAlbumSongs } from '../player/mainQueue';
import { usePillSpace } from '../navigation/GlassTabBar';
import type { RootStackParamList } from '../navigation/RootStack';
import { useFavouritesStore } from '../store/favouritesStore';
import { usePlayerStore } from '../store/playerStore';
import { usePlaysStore } from '../store/playsStore';
import { useToastStore } from '../store/toastStore';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { shorten } from '../utils/format';

const SIDE = 20;
const HEADER = 380; // height of the photo at the top
const BIO_LETTERS = 300; // a longer bio gets "Read more..."
const RELATED = 104; // a photo in "Also on your Pi"
const CARD = 160; // discography cover size
const ACTIVE = '#E879F9'; // shuffle when it's on

type Filter = 'all' | 'album' | 'single';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'album', label: 'Albums' },
  { key: 'single', label: 'Singles & EPs' },
];

// Until the photo and bio are there (see fetchArtistInfo).
const NO_INFO: ArtistInfo = { image: null, bio: '', related: [] };

type MenuAction = 'next' | 'queue' | 'none';
const MENU_OPTIONS: SortOption<MenuAction>[] = [
  { value: 'next', label: 'Play next', icon: 'skip-next-circle-outline' },
  { value: 'queue', label: 'Add all to queue', icon: 'playlist-plus' },
];

// An artist's page, opened by tapping an artist's name anywhere in the app
// (except on Home). From the top:
//  • A big photo with the name and "34 songs on your Pi · 4 releases".
//    It scrolls away slower than the page (parallax) and stretches when you
//    pull down.
//  • Follow, ⋮ (play next / add all to queue), shuffle and play.
//  • Popular: the 6 songs you played most, and "See all" for every song.
//  • Discography: albums and singles, with filter chips. Tap one to play it.
//  • About: a second photo, the start of the bio ("Read more..." opens the
//    rest) and genres.
//  • Also on your Pi: similar artists that are in your library.
export function ArtistScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Artist'>>();
  const insets = useSafeAreaInsets();
  const pillSpace = usePillSpace();

  const [page, setPage] = useState<ArtistPage | null>(null);
  const [info, setInfo] = useState<ArtistInfo>(NO_INFO);
  // Why there's nothing to show, or null while loading.
  const [problem, setProblem] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [songMenu, setSongMenu] = useState<{
    song: Song;
    anchor: MenuAnchor;
  } | null>(null);
  const [artistMenu, setArtistMenu] = useState<MenuAnchor | null>(null);
  const moreButton = useRef<ComponentRef<typeof View>>(null);
  const scrollY = useRef(new Animated.Value(0)).current;

  const isFollowing = useFavouritesStore(
    state => params.artistId in state.artistIds,
  );
  const toggleFollow = useFavouritesStore(state => state.toggleFollow);
  const current = usePlayerStore(state => state.current);
  const isPlaying = usePlayerStore(state => state.isPlaying);
  const sourceId = usePlayerStore(state => state.sourceId);
  const shuffle = usePlayerStore(state => state.shuffle);
  const { playList, togglePlay, toggleShuffle, playNext, addToQueue } =
    usePlayerStore.getState();

  // Load the artist. `cancelled` stops an old answer from replacing a newer
  // one if the page is left before it arrives.
  useEffect(() => {
    let cancelled = false;
    fetchArtistPage(params.artistId)
      .then(result => {
        if (cancelled) return;
        setPage(result);
        if (!result) setProblem("This artist couldn't be found.");
      })
      .catch(
        () =>
          !cancelled &&
          setProblem("Can't reach the Pi. Check your connection."),
      );
    // The photo and bio come from the internet and may take longer (or not
    // come at all), so the page doesn't wait for them.
    fetchArtistInfo(params.artistId)
      .then(result => !cancelled && setInfo(result))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [params.artistId]);

  // A song was counted as played while this page is open: count along, so
  // Popular is always in the right order.
  useEffect(
    () =>
      usePlaysStore.subscribe(({ last }) => {
        if (last) setPage(shown => shown && withPlay(shown, last.songId));
      }),
    [],
  );

  const back = (
    <Pressable
      onPress={navigation.goBack}
      hitSlop={8}
      style={[styles.back, { top: insets.top + 10 }]}
      accessibilityRole="button"
      accessibilityLabel="Back"
    >
      <MaterialCommunityIcons
        name="chevron-left"
        size={30}
        color={colors.textPrimary}
      />
    </Pressable>
  );

  if (!page) {
    return (
      <View style={[styles.screen, styles.center]}>
        {problem ? (
          <Text style={styles.bio}>{problem}</Text>
        ) : (
          <ActivityIndicator color={colors.accentLight} />
        )}
        {back}
      </View>
    );
  }

  const { artist, songs, popular, releases } = page;
  const artistSource = `artist-${artist.id}`;
  const playingThis = sourceId === artistSource;
  const shownSongs = showAll ? songs : popular;
  const shownReleases =
    filter === 'all' ? releases : releases.filter(r => r.kind === filter);

  // The big play button: pause/resume when this artist is already playing,
  // otherwise start their songs (shuffled when shuffle is on).
  const onPlay = () =>
    playingThis ? togglePlay() : playList(songs, artistSource);

  const openArtistMenu = () =>
    moreButton.current?.measureInWindow((x, y, width, height) =>
      setArtistMenu({ x, y, width, height }),
    );
  const onMenu = (action: MenuAction) => {
    const { showToast } = useToastStore.getState();
    const one = songs.length === 1;
    const name = one ? songs[0].title : `${songs.length} songs`;
    if (action === 'next') {
      // playNext puts a song first, so add them last-to-first.
      [...songs].reverse().forEach(playNext);
      showToast({ name, message: 'will play next' });
    } else if (action === 'queue') {
      songs.forEach(addToQueue);
      showToast({
        name,
        message: `${one ? 'has' : 'have'} been added to your queue`,
      });
    }
    setArtistMenu(null);
  };

  // The photo moves up at half the page's speed, and grows when the page is
  // pulled down past the top.
  const photoMove = scrollY.interpolate({
    inputRange: [-HEADER, 0, HEADER],
    outputRange: [-HEADER / 2, 0, HEADER / 2],
    extrapolateRight: 'clamp',
  });
  const photoScale = scrollY.interpolate({
    inputRange: [-HEADER, 0],
    outputRange: [2, 1],
    extrapolateRight: 'clamp',
  });

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true },
        )}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: pillSpace + 24 }}
      >
        {/* ── Photo with the name ── */}
        <View style={styles.header}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { transform: [{ translateY: photoMove }, { scale: photoScale }] },
            ]}
          >
            <ArtistPhoto name={artist.name} image={info.image} />
          </Animated.View>
          {/* Fades the photo into the page at the bottom. */}
          <LinearGradient
            colors={['rgba(11,7,20,0)', 'rgba(11,7,20,0.6)', colors.background]}
            locations={[0.35, 0.7, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.headerText}>
            <Text style={styles.name} numberOfLines={2} adjustsFontSizeToFit>
              {artist.name}
            </Text>
            <Text style={styles.stats}>
              {songs.length} songs on your Pi · {releases.length} releases
            </Text>
          </View>
        </View>

        {/* ── Follow, ⋮, shuffle, play ── */}
        <View style={styles.actions}>
          <Pressable
            onPress={() => toggleFollow(artist.id)}
            style={({ pressed }) => [
              styles.follow,
              isFollowing && styles.following,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: isFollowing }}
          >
            <Text style={styles.followText}>
              {isFollowing ? 'Following' : 'Follow'}
            </Text>
          </Pressable>
          <Pressable
            ref={moreButton}
            onPress={openArtistMenu}
            hitSlop={10}
            style={styles.more}
            accessibilityRole="button"
            accessibilityLabel="More options"
          >
            <MaterialCommunityIcons
              name="dots-vertical"
              size={26}
              color={colors.textSecondary}
            />
          </Pressable>
          <View style={styles.flex} />
          <Pressable
            onPress={toggleShuffle}
            hitSlop={10}
            style={styles.shuffle}
            accessibilityRole="button"
            accessibilityLabel={shuffle ? 'Shuffle on' : 'Shuffle off'}
          >
            <MaterialCommunityIcons
              name="shuffle-variant"
              size={28}
              color={shuffle ? ACTIVE : colors.textSecondary}
            />
          </Pressable>
          <Pressable
            onPress={onPlay}
            style={({ pressed }) => [styles.play, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={playingThis && isPlaying ? 'Pause' : 'Play'}
          >
            <LinearGradient
              colors={['#C084FC', colors.accentDeep]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[StyleSheet.absoluteFill, styles.playFill]}
            />
            <MaterialCommunityIcons
              name={playingThis && isPlaying ? 'pause' : 'play'}
              size={32}
              color={colors.textPrimary}
            />
          </Pressable>
        </View>

        {/* ── Popular ── */}
        <Text style={styles.section}>{showAll ? 'All songs' : 'Popular'}</Text>
        {shownSongs.map((song, i) => (
          <SongLine
            key={song.id}
            rank={i + 1}
            song={song}
            isCurrent={current?.id === song.id}
            // Then the ones below it, then everything else by them.
            onPress={() => playList([...shownSongs, ...songs], artistSource, i)}
            onMore={anchor => setSongMenu({ song, anchor })}
          />
        ))}
        {songs.length > POPULAR_COUNT && (
          <Pressable
            onPress={() => setShowAll(value => !value)}
            style={styles.seeAll}
            accessibilityRole="button"
          >
            <Text style={styles.link}>
              {showAll ? 'Show less' : `See all ${songs.length} songs`}
            </Text>
          </Pressable>
        )}

        {/* ── Discography ── */}
        <Text style={styles.section}>Discography</Text>
        <View style={styles.chips}>
          {FILTERS.map(item => {
            const selected = item.key === filter;
            return (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                style={[styles.chip, selected && styles.chipSelected]}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
              >
                <Text
                  style={[styles.chipText, selected && styles.chipTextSelected]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cards}
        >
          {shownReleases.map(release => (
            <ReleaseCard
              key={release.id}
              release={release}
              onPress={() => playAlbumSongs(release.songs, release.id)}
            />
          ))}
        </ScrollView>

        {/* ── About ── */}
        {info.bio !== '' && (
          <>
            <Text style={styles.section}>About</Text>
            <View style={styles.about}>
              <View style={styles.aboutPhoto}>
                <ArtistPhoto name={artist.name} image={info.image} second />
              </View>
              <View style={styles.aboutBody}>
                <Bio text={info.bio} />
                <View style={styles.genres}>
                  {page.genres.map(genre => (
                    <View key={genre} style={styles.genre}>
                      <Text style={styles.genreText}>{genre}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </>
        )}

        {/* ── Also on your Pi ── */}
        {info.related.length > 0 && (
          <>
            <Text style={styles.section}>Also on your Pi</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.related}
            >
              {info.related.map(other => (
                <Pressable
                  key={other.id}
                  onPress={() =>
                    navigation.dispatch(
                      StackActions.push('Artist', { artistId: other.id }),
                    )
                  }
                  style={({ pressed }) => [
                    styles.relatedItem,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                >
                  <View style={styles.relatedPhoto}>
                    <ArtistPhoto
                      name={other.name}
                      image={coverUrl(other.coverArt, RELATED)}
                    />
                  </View>
                  <Text style={styles.relatedName} numberOfLines={2}>
                    {other.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}
      </Animated.ScrollView>

      {back}

      {/* ⋮ menu: an invisible layer closes it on a tap outside. */}
      {artistMenu && (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setArtistMenu(null)}
          accessibilityLabel="Close menu"
        />
      )}
      <SortMenu
        visible={artistMenu !== null}
        options={MENU_OPTIONS}
        selected="none"
        onSelect={onMenu}
        style={[
          styles.menu,
          artistMenu && {
            top: artistMenu.y + artistMenu.height + 6,
            left: artistMenu.x,
          },
        ]}
      />

      <SongMenu
        song={songMenu?.song ?? null}
        anchor={songMenu?.anchor ?? null}
        onClose={() => setSongMenu(null)}
      />
    </View>
  );
}

// ─── The artist's photo, or a gradient picked from their name ─────────────
const PHOTO_COLORS: [string, string][] = [
  ['#7C3AED', '#1E1036'],
  ['#C026D3', '#2E1065'],
  ['#4F46E5', '#1E1036'],
  ['#DB2777', '#3B0764'],
  ['#0EA5E9', '#312E81'],
  ['#F97316', '#4C1D95'],
];
function ArtistPhoto({
  name,
  image,
  second = false,
}: {
  name: string;
  image: string | null; // its address
  second?: boolean; // the About photo: the same colours, the other way round
}) {
  const hash = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
  const [light, dark] = PHOTO_COLORS[hash % PHOTO_COLORS.length];
  return (
    <>
      <LinearGradient
        colors={second ? [dark, light] : [light, dark]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* On top of the gradient, which you see while the photo is loading
          and when there isn't one. */}
      {image && (
        <Image source={{ uri: image }} style={StyleSheet.absoluteFill} />
      )}
    </>
  );
}

// ─── The bio in About ──────────────────────────────────────────────────────
// Shows the first 300 characters. If there's more, "Read more..." under it
// opens the rest, and "Show less" closes it again.
function Bio({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const start = shorten(text, BIO_LETTERS);
  const isLong = start !== text;
  return (
    <>
      <Text style={styles.bio}>
        {/* The last word is probably cut in half, so leave it out, and
            any comma or full stop before it. */}
        {isLong && !open ? start.replace(/[\s.,;:–-]*\s\S*…$/, '…') : text}
      </Text>
      {isLong && (
        <Pressable
          onPress={() => setOpen(value => !value)}
          hitSlop={10}
          style={({ pressed }) => [styles.readMore, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.readMoreText}>
            {open ? 'Show less' : 'Read more...'}
          </Text>
        </Pressable>
      )}
    </>
  );
}

// ─── One Popular / All songs line ──────────────────────────────────────────
function SongLine({
  rank,
  song,
  isCurrent,
  onPress,
  onMore,
}: {
  rank: number;
  song: Song;
  isCurrent: boolean;
  onPress: () => void;
  onMore: (anchor: MenuAnchor) => void;
}) {
  const moreRef = useRef<ComponentRef<typeof View>>(null);
  const plays = song.playCount ?? 0;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.songRow, pressed && styles.pressed]}
    >
      <Text style={styles.rank}>{rank}</Text>
      <CoverImage source={song.coverArt} size={52} radius={10} />
      <View style={styles.songText}>
        <Text
          style={[styles.songTitle, isCurrent && styles.songTitleCurrent]}
          numberOfLines={1}
        >
          {song.title}
        </Text>
        <Text style={styles.songPlays} numberOfLines={1}>
          {plays === 1 ? '1 play' : `${plays} plays`} by you
        </Text>
      </View>
      <Pressable
        ref={moreRef}
        onPress={() =>
          moreRef.current?.measureInWindow((x, y, width, height) =>
            onMore({ x, y, width, height }),
          )
        }
        hitSlop={10}
        style={styles.more}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${song.title}`}
      >
        <MaterialCommunityIcons
          name="dots-vertical"
          size={22}
          color={colors.textSecondary}
        />
      </Pressable>
    </Pressable>
  );
}

// ─── One album or single in Discography ───────────────────────────────────
function ReleaseCard({
  release,
  onPress,
}: {
  release: Release;
  onPress: () => void;
}) {
  const details =
    release.kind === 'single'
      ? `${release.year} · Single`
      : `${release.year} · Album · ${release.songCount} songs`;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Play ${release.name}`}
    >
      <CoverImage source={release.coverArt} size={CARD} radius={18} />
      <Text style={styles.cardTitle} numberOfLines={1}>
        {release.name}
      </Text>
      <Text style={styles.cardDetails} numberOfLines={1}>
        {details}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  back: {
    position: 'absolute',
    left: 14,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 12, 36, 0.6)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },

  // Header
  header: {
    height: HEADER,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  headerText: {
    paddingHorizontal: SIDE,
    paddingBottom: 14,
  },
  name: {
    color: colors.textPrimary,
    fontSize: 46,
    fontWeight: '900',
    letterSpacing: -1,
  },
  stats: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 4,
  },

  // Actions
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SIDE,
    paddingVertical: 8,
  },
  follow: {
    height: 38,
    paddingHorizontal: 18,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    justifyContent: 'center',
  },
  following: {
    borderColor: colors.accentLight,
    backgroundColor: 'rgba(196, 181, 253, 0.12)',
  },
  followText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  more: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  shuffle: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  play: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOpacity: 0.7,
    shadowRadius: 16,
    elevation: 12,
  },
  playFill: {
    borderRadius: 31,
  },
  menu: {
    position: 'absolute',
    width: 220,
  },

  // Sections
  section: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    paddingHorizontal: SIDE,
    marginTop: 26,
    marginBottom: 12,
  },
  songRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: SIDE,
    paddingRight: SIDE - 10,
    paddingVertical: 7,
  },
  rank: {
    width: 26,
    color: colors.textSecondary,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  songText: {
    flex: 1,
    marginLeft: 14,
  },
  songTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  songTitleCurrent: {
    color: colors.accentLight,
  },
  songPlays: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  seeAll: {
    paddingLeft: SIDE + 40,
    paddingVertical: 12,
  },
  link: {
    color: colors.accentLight,
    fontSize: 15,
    fontWeight: '700',
  },

  // Discography
  chips: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: SIDE,
    marginBottom: 14,
  },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: colors.textPrimary,
  },
  cards: {
    gap: 14,
    paddingHorizontal: SIDE,
  },
  card: {
    width: CARD,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 8,
  },
  cardDetails: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },

  // About
  about: {
    marginHorizontal: SIDE,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  aboutPhoto: {
    height: 180,
  },
  aboutBody: {
    padding: 18,
  },
  bio: {
    color: colors.textPrimary,
    fontSize: 15,
    lineHeight: 23,
  },
  readMore: {
    alignSelf: 'flex-start', // only the words can be tapped, not the whole line
    marginTop: 8,
  },
  readMoreText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  genres: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  genre: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(124, 58, 237, 0.25)',
  },
  genreText: {
    color: colors.textPrimary,
    fontSize: 13,
  },

  // Also on your Pi
  related: {
    gap: 18,
    paddingHorizontal: SIDE,
  },
  relatedItem: {
    width: RELATED,
    alignItems: 'center',
  },
  relatedPhoto: {
    width: RELATED,
    height: RELATED,
    borderRadius: RELATED / 2,
    overflow: 'hidden',
  },
  relatedName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
  },
});
