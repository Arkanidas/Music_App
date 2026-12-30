import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BlurTargetView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ComponentProps,
  ComponentRef,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtistPanel } from '../components/ArtistPanel';
import { BubbleReveal } from '../components/BubbleReveal';
import { CoverImage } from '../components/CoverImage';
import { ArtistLink } from '../components/ArtistLink';
import { Fade } from '../components/Fade';
import { GenreBackground } from '../components/GenreBackground';
import { HeartButton } from '../components/HeartButton';
import { LyricsPanel } from '../components/LyricsPanel';
import { RainbowGlow } from '../components/RainbowGlow';
import { PlayerTab, PlayerTabs } from '../components/PlayerTabs';
import { MenuAnchor, SongMenu } from '../components/SongMenu';
import { WaveformSlider } from '../components/WaveformSlider';
import { useBubbleClose } from '../hooks/useBubbleClose';
import { useGenre } from '../hooks/useGenre';
import { useFavouritesStore } from '../store/favouritesStore';
import { usePlayerStore } from '../store/playerStore';
import { OwnBlurTarget } from '../theme/BlurTarget';
import { colors } from '../theme/colors';
import { Song } from '../types/music';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const SIDE = 20; // space at the left and right of the page
const ACTIVE = '#E879F9'; // shuffle / loop when they're on
const TOP_BAR = 52; // the row with the ⌄ button

// The full player, opened by tapping the Now Playing pill. It bursts out of
// the pill like a bubble and covers the whole app (no tab bar); ⌄ or the
// phone's back gesture shrinks it back into the pill (see BubbleReveal).
// It has two sections:
//  • Top (always the same): the cover, title, artist (tap it for their
//    page), ♥ and ⋮.
//  • Bottom (changes): a panel picked with the icons at the very bottom.
//    Controls (the default) has the waveform and the play buttons, Lyrics is
//    karaoke, Artist tells about the artist.
export function PlayerScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const current = usePlayerStore(state => state.current);
  const isFavourite = useFavouritesStore(state =>
    current ? state.songIds[current.id] === true : false,
  );
  const genre = useGenre(current);
  const toggleFavourite = useFavouritesStore(state => state.toggleFavourite);

  const [tab, setTab] = useState<PlayerTab>('controls');
  const [menu, setMenu] = useState<MenuAnchor | null>(null);
  // The page's background: the glass bar at the bottom blurs this.
  const backdrop = useRef<ComponentRef<typeof View>>(null);
  const menuButton = useRef<ComponentRef<typeof View>>(null);

  // ⌄ and the back gesture shrink the bubble first, then leave the page.
  const { closing, onClosed } = useBubbleClose();

  // The cover is 78% of the page's width, but never taller than 36% of the
  // screen, so the bottom section still fits on shorter phones.
  const coverSize = Math.min(width * 0.78, height * 0.36, 364);

  if (!current) {
    // Nothing loaded (e.g. the queue was cleared): just a way back.
    return (
      <BubbleReveal closing={closing} onClosed={onClosed}>
        <View style={[styles.page, { paddingTop: insets.top }]}>
          <CloseButton onPress={navigation.goBack} />
          <Text style={styles.empty}>Nothing is playing</Text>
        </View>
      </BubbleReveal>
    );
  }

  const openMenu = () =>
    menuButton.current?.measureInWindow((x, y, w, h) =>
      setMenu({ x, y, width: w, height: h }),
    );

  return (
    // BubbleReveal: the opening and closing animation.
    // OwnBlurTarget: lets the song menu blur this page behind it.
    <BubbleReveal closing={closing} onClosed={onClosed}>
      <OwnBlurTarget>
        <View style={[styles.page, { paddingTop: insets.top }]}>
          {/* Dark purple fading to black, and on top of that the moving
              background of the song's genre, if it has one. */}
          <BlurTargetView ref={backdrop} style={StyleSheet.absoluteFill}>
            <LinearGradient
              colors={[colors.backgroundTop, colors.background]}
              locations={[0, 0.6]}
              style={StyleSheet.absoluteFill}
            />
            <GenreBackground genre={genre} />
          </BlurTargetView>

          <CloseButton onPress={navigation.goBack} />

          {/* ── Top section: cover, title, artist, ♥, ⋮ ── */}
          <View style={styles.top}>
            <View style={styles.cover}>
              <CoverImage
                source={current.coverArt}
                size={coverSize}
                radius={coverSize * 0.12}
              />
            </View>

            <View style={styles.titleRow}>
              <View style={styles.titleText}>
                <Text style={styles.title} numberOfLines={1}>
                  {current.title}
                </Text>
                <ArtistLink
                  artistId={current.artistId}
                  name={current.artist}
                  style={styles.artist}
                  numberOfLines={1}
                />
              </View>
              <HeartButton
                isFavourite={isFavourite}
                onPress={() => toggleFavourite(current.id)}
              />
              <Pressable
                ref={menuButton}
                onPress={openMenu}
                hitSlop={8}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel="More options"
              >
                <MaterialCommunityIcons
                  name="dots-vertical"
                  size={26}
                  color={colors.textPrimary}
                />
              </Pressable>
            </View>
          </View>

          {/* ── Bottom section: the open panel, then the icons ── */}
          <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
            {/* A panel of its own, unless the genre has a background: that
                one runs on behind the whole page. */}
            <Fade visible={!genre}>
              <LinearGradient
                colors={['#1E1236', colors.background]}
                style={[StyleSheet.absoluteFill, styles.bottomFill]}
              />
            </Fade>
            <FadeIn key={tab} style={styles.panel}>
              {tab === 'controls' && (
                <ControlsPanel
                  song={current}
                  color={genre?.color}
                  restColor={genre?.restColor}
                />
              )}
              {tab === 'lyrics' && <LyricsPanel song={current} />}
              {tab === 'artist' && (
                <ArtistPanel
                  name={current.artist}
                  artistId={current.artistId}
                />
              )}
            </FadeIn>

            <PlayerTabs selected={tab} onSelect={setTab} backdrop={backdrop} />
          </View>

          <SongMenu
            song={menu ? current : null}
            anchor={menu}
            onClose={() => setMenu(null)}
          />
        </View>
      </OwnBlurTarget>
    </BubbleReveal>
  );
}

// ─── The Controls panel: waveform and play buttons ─────────────────────────
// Its own component so that only this part re-draws every second as the
// song plays, not the cover and title above.
function ControlsPanel({
  song,
  color,
  restColor,
}: {
  song: Song;
  color?: string; // of the timeline
  restColor?: string; // of the part that wasn't played yet
}) {
  const isPlaying = usePlayerStore(state => state.isPlaying);
  const position = usePlayerStore(state => state.position);
  const shuffle = usePlayerStore(state => state.shuffle);
  const loopSong = usePlayerStore(state => state.loopSong);
  const {
    togglePlay,
    skipNext,
    skipPrevious,
    setPosition,
    toggleShuffle,
    toggleLoopSong,
  } = usePlayerStore.getState();

  return (
    <View style={styles.controlsPanel}>
      <WaveformSlider
        songId={song.id}
        duration={song.duration}
        position={position}
        onSeek={setPosition}
        color={color}
        restColor={restColor}
      />
      <View style={styles.controls}>
        <SmallButton
          icon="shuffle-variant"
          label={shuffle ? 'Shuffle on' : 'Shuffle off'}
          color={shuffle ? ACTIVE : colors.textSecondary}
          onPress={toggleShuffle}
        />
        <SmallButton
          icon="skip-previous"
          label="Previous"
          size={36}
          color={colors.textPrimary}
          onPress={skipPrevious}
        />
        <PlayButton isPlaying={isPlaying} onPress={togglePlay} />
        <SmallButton
          icon="skip-next"
          label="Next"
          size={36}
          color={colors.textPrimary}
          onPress={skipNext}
        />
        <SmallButton
          icon={loopSong ? 'repeat-once' : 'repeat'}
          label={loopSong ? 'Loop on' : 'Loop off'}
          color={loopSong ? ACTIVE : colors.textSecondary}
          onPress={toggleLoopSong}
        />
      </View>
    </View>
  );
}

// ─── Fades its content in when it first appears ────────────────────────────
// Given a new `key` each time the tab changes, so every panel fades in
// (and rises 8 px) instead of popping in.
function FadeIn({
  children,
  style,
}: {
  children: React.ReactNode;
  style: ComponentProps<typeof View>['style'];
}) {
  const appear = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(appear, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [appear]);
  const translateY = appear.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });
  return (
    <Animated.View
      style={[style, { opacity: appear, transform: [{ translateY }] }]}
    >
      {children}
    </Animated.View>
  );
}

// ─── ⌄ at the top left: closes the player ──────────────────────────────────
function CloseButton({ onPress }: { onPress: () => void }) {
  return (
    <View style={styles.topBar}>
      <Pressable
        onPress={onPress}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Close player"
      >
        <MaterialCommunityIcons
          name="chevron-down"
          size={34}
          color={colors.textPrimary}
        />
      </Pressable>
    </View>
  );
}

// ─── Shuffle, previous, next, repeat ───────────────────────────────────────
function SmallButton({
  icon,
  label,
  color,
  onPress,
  size = 28,
}: {
  icon: IconName;
  label: string;
  color: string;
  onPress: () => void;
  size?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} size={size} color={color} />
    </Pressable>
  );
}

// ─── The big play/pause button: dark glass with a rainbow light ───────
const PLAY = 84;
function PlayButton({
  isPlaying,
  onPress,
}: {
  isPlaying: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.playWrap}>
      <RainbowGlow size={PLAY} isPlaying={isPlaying} />
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        style={styles.play}
      >
        <MaterialCommunityIcons
          name={isPlaying ? 'pause' : 'play'}
          size={40}
          color={colors.textPrimary}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    height: TOP_BAR,
    justifyContent: 'center',
    paddingHorizontal: SIDE - 4,
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 120,
  },

  // Top section
  top: {
    paddingBottom: 18,
  },
  cover: {
    alignSelf: 'center',
    // A soft shadow under the cover lifts it off the background.
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 18,
    borderRadius: 40,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SIDE,
    marginTop: 22,
  },
  titleText: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
  },
  artist: {
    color: colors.textSecondary,
    fontSize: 17,
    marginTop: 2,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Bottom section: a panel with rounded top corners, filling the rest
  bottom: {
    flex: 1,
    paddingTop: 21,
  },
  bottomFill: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  panel: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: SIDE,
  },
  controlsPanel: {
    gap: 18,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  smallButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.55,
  },
  playWrap: {
    width: PLAY,
    height: PLAY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    width: PLAY,
    height: PLAY,
    borderRadius: PLAY / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(40, 30, 64, 0.85)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
});
