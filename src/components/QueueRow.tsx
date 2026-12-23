import { MaterialCommunityIcons } from '@expo/vector-icons';
import { memo } from 'react';
import {
  GestureResponderHandlers,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
  isCurrent?: boolean; // it's playing: the title lights up
  onPress?: (songId: string) => void;
};

// One song in the queue: cover, title and artist, length, and a drag handle
// (the six dots). Hold the handle for a second, then drag to reorder.
// memo: a row is only redrawn when something about it changed, which keeps
// dragging smooth in a long queue.
export const QueueRow = memo(function Row({
  song,
  dragHandlers,
  holding = false,
  isCurrent = false,
  onPress,
}: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onPress?.(song.id)}
        accessibilityRole="button"
        accessibilityLabel={`Play ${song.title}`}
        style={({ pressed }) => [styles.song, pressed && styles.pressed]}
      >
        <CoverImage source={song.coverArt} size={52} radius={12} />
        <View style={styles.text}>
          <Text
            style={[styles.title, isCurrent && styles.titleCurrent]}
            numberOfLines={1}
          >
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
      </Pressable>

      {/* The drag handle. Only this part reacts to holding and dragging, so
          the rest of the row can still be used to scroll the list. */}
      <View
        {...dragHandlers}
        style={styles.handle}
        hitSlop={8}
        accessibilityLabel={`Reorder ${song.title}`}
      >
        {/* "none": touches always land on the handle itself, never on the
            icon, so QueueList can tell where in the row the finger is. */}
        <View pointerEvents="none">
          <MaterialCommunityIcons
            name="drag-vertical"
            size={24}
            color={holding ? colors.accentLight : colors.textSecondary}
          />
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  song: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.6,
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
  titleCurrent: {
    color: colors.accentLight,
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
