import { ImageSourcePropType, Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '../theme/colors';
import { Album, Song } from '../types/music';
import { CoverImage } from './CoverImage';

// What a card needs to show. Songs and albums are turned into this shape,
// so the same card works for both (and later for artists and playlists).
export type CardItem = {
  id: string;
  title: string;
  subtitle: string;
  coverArt: ImageSourcePropType | null;
};

// Converters: pick the fields a card needs from a Song or an Album.
export const songToCard = (song: Song): CardItem => ({
  id: song.id,
  title: song.title,
  subtitle: song.artist,
  coverArt: song.coverArt,
});

export const albumToCard = (album: Album): CardItem => ({
  id: album.id,
  title: album.name,
  subtitle: album.artist,
  coverArt: album.coverArt,
});

type Props = {
  item: CardItem;
  width: number; // the cover is a square this wide; the text wraps to fit
  onPress?: (item: CardItem) => void; // later: play the song / open the album
};

// A big square cover with a title and subtitle under it.
// Used in the horizontal sections on Home and in the "See all" grids.
export function MediaCard({ item, width, onPress }: Props) {
  return (
    <Pressable
      onPress={() => onPress?.(item)}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}
    >
      <CoverImage source={item.coverArt} size={width} radius={4} />
      {/* Title: one line, cut off with "…". Subtitle: up to two lines,
          like "The Polish Ambassador" in the Spotify example. */}
      <Text style={styles.title} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.subtitle} numberOfLines={2}>
        {item.subtitle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.6,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 8,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 2,
  },
});
