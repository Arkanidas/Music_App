import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { Playlist } from '../types/music';
import { CoverImage } from './CoverImage';

type Props = {
  playlist: Playlist;
  onPress?: (playlist: Playlist) => void; // opens the playlist's page
};

// "1203" → "1,203 songs", "1" → "1 song"
function songCountText(count: number) {
  return `${count.toLocaleString('en-US')} ${count === 1 ? 'song' : 'songs'}`;
}

// A purple pin shown before the subtitle of pinned playlists.
function PinIcon() {
  return (
    <MaterialCommunityIcons
      name="pin"
      size={13}
      color={colors.accent}
      style={styles.pin}
    />
  );
}

// List view: one playlist per row, cover on the left, text on the right.
export function PlaylistRow({ playlist, onPress }: Props) {
  return (
    <Pressable
      onPress={() => onPress?.(playlist)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <CoverImage source={playlist.coverArt} size={64} radius={12} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {playlist.name}
        </Text>
        <View style={styles.subtitleLine}>
          {playlist.pinned && <PinIcon />}
          <Text style={styles.subtitle} numberOfLines={1}>
            Playlist • {songCountText(playlist.songCount)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

// Grid view: a square cover with the name and song count under it.
// `width` comes from the screen, so 3 tiles always fill one row.
export function PlaylistTile({
  playlist,
  width,
  onPress,
}: Props & { width: number }) {
  return (
    <Pressable
      onPress={() => onPress?.(playlist)}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}
    >
      <CoverImage source={playlist.coverArt} size={width} radius={14} />
      <Text style={styles.tileTitle} numberOfLines={1}>
        {playlist.name}
      </Text>
      <View style={styles.subtitleLine}>
        {playlist.pinned && <PinIcon />}
        <Text style={styles.tileSubtitle} numberOfLines={1}>
          {songCountText(playlist.songCount)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.6,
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
    fontWeight: '600',
  },
  subtitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  pin: {
    marginRight: 4,
    transform: [{ rotate: '45deg' }], // a tilted pin, like a pushpin
  },
  subtitle: {
    flexShrink: 1, // let long text be cut with "…" instead of overflowing
    color: colors.textSecondary,
    fontSize: 13,
  },
  tileTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 8,
  },
  tileSubtitle: {
    flexShrink: 1,
    color: colors.textSecondary,
    fontSize: 12,
  },
});
