import { MaterialCommunityIcons } from '@expo/vector-icons';
import { GestureResponderHandlers, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { formatDuration } from '../utils/format';
import { ArtistLink } from './ArtistLink';
import { CoverImage } from './CoverImage';

// Every queue row is exactly this tall. Dragging relies on it: moving a
// finger ROW_HEIGHT pixels means moving the song one place.
export const ROW_HEIGHT = 68;

type Props = {
  song: Song;
  // Touch handlers for the drag handle (from a PanResponder).
  dragHandlers?: GestureResponderHandlers;
  // True while the finger is holding the handle, before the drag starts.
  holding?: boolean;
};

// One song in the queue: cover, title and artist, length, and a drag handle
// (the six dots). Hold the handle for a second, then drag to reorder.
export function QueueRow({ song, dragHandlers, holding = false }: Props) {
  return (
    <View style={styles.row}>
      <CoverImage source={song.coverArt} size={52} radius={12} />
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {song.title}
        </Text>
        <ArtistLink
          artistId={song.artistId}
          name={song.artist}
          style={styles.artist}
          numberOfLines={1}
        />
      </View>
      <Text style={styles.duration}>{formatDuration(song.duration)}</Text>

      {/* The drag handle. Only this part reacts to holding and dragging, so
          the rest of the row can still be used to scroll the list. */}
      <View
        {...dragHandlers}
        style={styles.handle}
        hitSlop={8}
        accessibilityLabel={`Reorder ${song.title}`}
      >
        <MaterialCommunityIcons
          name="drag-vertical"
          size={24}
          color={holding ? colors.accentLight : colors.textSecondary}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  text: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  artist: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 2,
  },
  duration: {
    color: colors.textSecondary,
    fontSize: 14,
    // Digits all get the same width, so durations line up in a column.
    fontVariant: ['tabular-nums'],
  },
  handle: {
    width: 44,
    height: ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
});
