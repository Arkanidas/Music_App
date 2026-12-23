import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { ComponentProps, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { usePlayerStore } from '../store/playerStore';
import { useToastStore } from '../store/toastStore';
import { useRecommendationsStore } from '../store/recommendationsStore';
import { useScreenBlurTarget } from '../theme/BlurTarget';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { useAddToPlaylist } from '../hooks/useAddToPlaylist';
import { useOpenArtist } from '../hooks/useOpenArtist';
import { ArtistLink } from './ArtistLink';
import { CoverImage } from './CoverImage';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

// Where the ⋯ button is on screen, so the menu can open right next to it.
export type MenuAnchor = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type Props = {
  song: Song | null; // the song the menu is for; null = closed
  anchor: MenuAnchor | null;
  onClose: () => void;
  // Adds "Don't recommend this". Only Home shows recommendations, so only
  // Home's menu has it.
  canHide?: boolean;
};

const MENU_WIDTH = 250;
const GAP = 6; // space between the ⋯ button and the menu
const EDGE = 12; // the menu never gets closer than this to the screen edge

// The options menu for one song: a header with the song, then the actions.
// It opens beside the ⋯ button that was tapped, over a blurred, dimmed screen.
export function SongMenu({ song, anchor, onClose, canHide = false }: Props) {
  const playNext = usePlayerStore(state => state.playNext);
  const addToQueue = usePlayerStore(state => state.addToQueue);
  const showToast = useToastStore(state => state.showToast);
  const dontRecommend = useRecommendationsStore(state => state.dontRecommend);
  const blurTarget = useScreenBlurTarget();
  const openArtist = useOpenArtist();
  const addToPlaylist = useAddToPlaylist();

  // Keep showing the last song while the menu fades out after closing,
  // otherwise the content would vanish before the animation is done.
  const [shown, setShown] = useState<{ song: Song; anchor: MenuAnchor } | null>(
    null,
  );
  // Size of the whole screen. Taken from the app's window and not measured
  // inside the Modal: Android first lays a Modal out with a guessed height
  // (too short) and corrects it a moment later, which made the menu flash in
  // the wrong place before jumping to the right one.
  const screen = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const isOpen = song !== null && anchor !== null;

  useEffect(() => {
    if (isOpen) {
      setShown({ song, anchor });
      Animated.spring(progress, {
        toValue: 1,
        damping: 18,
        stiffness: 260,
        mass: 0.8,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(progress, {
        toValue: 0,
        duration: 140,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => finished && setShown(null));
    }
  }, [isOpen, song, anchor, progress]);

  if (!shown) {
    return null;
  }

  // Run an action, then close the menu.
  const run = (action?: () => void) => () => {
    action?.();
    onClose();
  };

  const items: { label: string; icon: IconName; onPress: () => void }[] = [
    {
      label: 'Play next',
      icon: 'skip-next-circle-outline',
      onPress: run(() => {
        playNext(shown.song);
        showToast({ name: shown.song.title, message: 'will play next' });
      }),
    },
    {
      label: 'Add to queue',
      icon: 'playlist-plus',
      onPress: run(() => {
        addToQueue(shown.song);
        showToast({
          name: shown.song.title,
          message: 'has been added to your queue',
        });
      }),
    },
    // Opens the page for picking playlists.
    {
      label: 'Add to playlist',
      icon: 'plus-box-multiple-outline',
      onPress: run(() => {
        const open = () => addToPlaylist(shown.song);
        // iOS can't open a page over the app while this menu (a Modal) is
        // still closing, so there it waits until the menu is gone.
        if (Platform.OS === 'ios') setTimeout(open, 200);
        else open();
      }),
    },
    {
      label: 'Go to artist',
      icon: 'account-music-outline',
      onPress: run(() => openArtist(shown.song.artistId)),
    },
  ];

  // Open upwards when the button is in the lower half of the screen, so the
  // menu always has room. It lines up with the button's right edge.
  const a = shown.anchor;
  const openUp = a.y + a.height / 2 > screen.height / 2;
  const position = {
    right: Math.max(EDGE, screen.width - (a.x + a.width)),
    ...(openUp
      ? { bottom: Math.max(EDGE, screen.height - a.y + GAP) }
      : { top: a.y + a.height + GAP }),
    // Grow out of the corner closest to the button.
    transformOrigin: openUp ? 'bottom right' : 'top right',
  } as const;

  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1],
  });

  return (
    // A Modal draws above everything, including the tab bar.
    // statusBarTranslucent / navigationBarTranslucent let it cover the whole
    // screen, so its coordinates match the ones measureInWindow gives us.
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose} // Android back button
    >
      <View
        // A fixed size, so the Modal's own guess doesn't matter.
        style={{ width: screen.width, height: screen.height }}
      >
        {/* Backdrop: blur + dark tint. Tapping it closes the menu. */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
          <BlurView
            style={StyleSheet.absoluteFill}
            tint="dark"
            intensity={30}
            blurMethod="dimezisBlurView"
            blurTarget={blurTarget}
          />
          <View style={[StyleSheet.absoluteFill, styles.dim]} />
        </Animated.View>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close menu"
        />

        <Animated.View
          style={[
            styles.menu,
            position,
            { opacity: progress, transform: [{ scale }] },
          ]}
        >
          <LinearGradient
            colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']}
            style={styles.highlight}
            pointerEvents="none"
          />

          {/* Which song this menu is for. */}
          <View style={styles.header}>
            <CoverImage source={shown.song.coverArt} size={40} radius={8} />
            <View style={styles.headerText}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {shown.song.title}
              </Text>
              <ArtistLink
                artistId={shown.song.artistId}
                name={shown.song.artist}
                style={styles.headerArtist}
                numberOfLines={1}
                onOpen={onClose}
              />
            </View>
          </View>
          <View style={styles.divider} />

          <View style={styles.list}>
            {items.map(item => (
              <MenuItem key={item.label} {...item} />
            ))}
          </View>

          {/* Set apart at the bottom, in red, because it removes something. */}
          {canHide && (
            <>
              <View style={styles.divider} />
              <View style={styles.list}>
                <MenuItem
                  label="Don't recommend this"
                  icon="cancel"
                  danger
                  onPress={run(() => dontRecommend(shown.song.id))}
                />
              </View>
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

// One row in the menu. It gets a soft highlight while pressed.
function MenuItem({
  label,
  icon,
  onPress,
  danger = false,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? colors.offline : colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="menuitem"
      style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={20}
        color={danger ? colors.offline : colors.textSecondary}
      />
      <Text style={[styles.itemLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dim: {
    backgroundColor: 'rgba(6, 3, 12, 0.45)',
  },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#1E1036',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    elevation: 16,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
  highlight: {
    ...StyleSheet.absoluteFill,
    height: 60,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  headerText: {
    flex: 1,
    marginLeft: 10,
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  headerArtist: {
    color: colors.accentLight,
    fontSize: 13,
    marginTop: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  list: {
    padding: 6,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 11,
    borderRadius: 12,
  },
  itemPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  itemLabel: {
    fontSize: 15,
    fontWeight: '500',
    marginLeft: 12,
  },
});
