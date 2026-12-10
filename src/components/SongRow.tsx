import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { CoverImage } from './CoverImage';

type Props = {
  song: Song;
  onPress?: (song: Song) => void; // tapping the row, later: play the song
  onMorePress?: (song: Song) => void; // tapping ⋯, later: open a menu
};

// Size of the album cover square on the left of the row.
const COVER_SIZE = 48;

// One song line: cover, title and artist, and a ⋯ button on the right.
// Used in Quick picks now, and later in album pages, search results and the queue.
export function SongRow({ song, onPress, onMorePress }: Props) {
  return (
    // Pressable is React Native's general "tap me" wrapper. `pressed`
    // is true while a finger is on it, which we use to dim the row.
    <Pressable
      onPress={() => onPress?.(song)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <CoverImage source={song.coverArt} size={COVER_SIZE} />

      {/* The middle column takes the free space. numberOfLines={1} cuts long
          names off with "…" so they never push the ⋯ button away. */}
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {song.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {song.artist}
        </Text>
      </View>

      <Pressable
        onPress={() => onMorePress?.(song)}
        // hitSlop makes the touch area bigger than the small icon,
        // so the button is easy to hit with a thumb.
        hitSlop={12}
        style={styles.more}
      >
        <MaterialCommunityIcons
          name="dots-horizontal"
          size={22}
          color={colors.textSecondary}
        />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  pressed: {
    opacity: 0.6,
  },
  text: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  artist: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 2,
  },
  more: {
    paddingHorizontal: 8,
  },
});
