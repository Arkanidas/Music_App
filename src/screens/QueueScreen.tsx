import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QueueList } from '../components/QueueList';
import { ArtistLink } from '../components/ArtistLink';
import { Turntable } from '../components/Turntable';
import { useTabBarSpace } from '../navigation/GlassTabBar';
import { usePlayerStore } from '../store/playerStore';
import { colors } from '../theme/colors';
import { formatTotalTime } from '../utils/format';

// The Queue tab: a turntable playing the current song at the top,
// and the list of songs up next in a rounded sheet below.
export function QueueScreen() {
  const insets = useSafeAreaInsets();
  // No Now Playing pill on this page, so only the tab bar needs space.
  const tabBarSpace = useTabBarSpace({ withPlayer: false });
  const { width } = useWindowDimensions();

  // Read from the shared player store. Each line subscribes to one piece,
  // so the screen only re-renders when one of these changes.
  const current = usePlayerStore(state => state.current);
  const queue = usePlayerStore(state => state.queue);
  const isPlaying = usePlayerStore(state => state.isPlaying);
  const togglePlay = usePlayerStore(state => state.togglePlay);
  const clearQueue = usePlayerStore(state => state.clearQueue);
  const moveInQueue = usePlayerStore(state => state.moveInQueue);

  // The record takes 62% of the screen width, but never more than 280 px.
  const recordSize = Math.min(width * 0.62, 280);

  // Total length of everything still to come.
  const secondsLeft = queue.reduce((sum, song) => sum + song.duration, 0);
  const songsText = `${queue.length} ${queue.length === 1 ? 'song' : 'songs'}`;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 20 }]}>
      {/* Turntable, centred. It's only a picture: play/pause is the button below. */}
      <View style={styles.turntable}>
        <Turntable size={recordSize} isPlaying={isPlaying} />
      </View>

      {/* What's playing, with a play/pause button on the right. */}
      {current && (
        <View style={styles.nowPlaying}>
          <View style={styles.nowPlayingText}>
            <Text style={styles.songTitle} numberOfLines={1}>
              {current.title}
            </Text>
            <ArtistLink
              artistId={current.artistId}
              name={current.artist}
              style={styles.songArtist}
              numberOfLines={1}
            />
          </View>
          <Pressable
            onPress={togglePlay}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            style={({ pressed }) => [
              styles.playButton,
              pressed && styles.pressed,
            ]}
          >
            <MaterialCommunityIcons
              name={isPlaying ? 'pause' : 'play'}
              size={28}
              color={colors.textPrimary}
            />
          </Pressable>
        </View>
      )}

      {/* The queue sheet: rounded top corners, glass background. */}
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <View>
            <Text style={styles.sheetTitle}>Queue</Text>
            <Text style={styles.sheetSubtitle}>
              {queue.length > 0
                ? `${songsText} · ${formatTotalTime(secondsLeft)} left`
                : 'Nothing up next'}
            </Text>
          </View>
          {queue.length > 0 && (
            <Pressable onPress={clearQueue} hitSlop={10}>
              {({ pressed }) => (
                <Text style={[styles.clear, pressed && styles.clearPressed]}>
                  Clear
                </Text>
              )}
            </Pressable>
          )}
        </View>

        {/* Hold the dots on a row for half a second, then drag to reorder. */}
        <QueueList
          songs={queue}
          onMove={moveInQueue}
          bottomInset={tabBarSpace}
          ListEmptyComponent={
            <Text style={styles.empty}>
              Your queue is empty. Songs you add will show up here.
            </Text>
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  turntable: {
    alignItems: 'center',
  },
  nowPlaying: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 24,
    marginBottom: 20,
  },
  nowPlayingText: {
    flex: 1,
    marginRight: 12,
  },
  songTitle: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  songArtist: {
    color: colors.textSecondary,
    fontSize: 16,
    marginTop: 2,
  },
  playButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glassPurple,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  pressed: {
    opacity: 0.6,
  },
  sheet: {
    flex: 1, // takes all the space under the turntable
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingTop: 22,
  },
  sheetHeader: {
    paddingHorizontal: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  sheetTitle: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  sheetSubtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 2,
  },
  clear: {
    color: colors.accentLight,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
  clearPressed: {
    color: colors.textPrimary,
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 32,
  },
});
