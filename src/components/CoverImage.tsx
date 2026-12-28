import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { coverUrl } from '../api/subsonic';
import { coverFile } from '../downloads/files';
import { useDownloadsStore } from '../store/downloadsStore';
import { useServerStore } from '../store/serverStore';
import { colors } from '../theme/colors';

type Props = {
  source: string | null; // the cover's id on the server, e.g. song.coverArt
  size: number; // width and height in pixels (covers are always square)
  radius?: number; // corner rounding
};

// An album cover, loaded from the Pi in the size it's drawn. Without a cover,
// or if it can't be loaded, it shows a grey square with a music note
// instead, so layouts never break.
export function CoverImage({ source, size, radius = 6 }: Props) {
  const box = { width: size, height: size, borderRadius: radius };

  // Draws it again when the app switches to the Pi's other address.
  const address = useServerStore(state => state.server?.address);
  // The cover that failed to load, and from which address.
  const [failed, setFailed] = useState<string | null>(null);
  const attempt = `${source} from ${address}`;
  // Covers of downloaded songs are on the phone, so they show without the Pi.
  const isHere = useDownloadsStore(state => !!source && !!state.covers[source]);
  const uri =
    source && attempt !== failed
      ? isHere
        ? coverFile(source).uri
        : coverUrl(source, size)
      : null;

  if (!uri) {
    return (
      <View style={[box, styles.fallback]}>
        <MaterialCommunityIcons
          name="music-note"
          size={size * 0.45} // the note grows and shrinks with the cover
          color={colors.textSecondary}
        />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={[box, styles.loading]}
      onError={() => setFailed(attempt)}
    />
  );
}

const styles = StyleSheet.create({
  loading: {
    backgroundColor: colors.glass, // seen until the picture is there
  },
  fallback: {
    backgroundColor: colors.glass, // see-through, so the aurora shows
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
