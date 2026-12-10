import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';

type Props = {
  source: ImageSourcePropType | null;
  size: number; // width and height in pixels (covers are always square)
  radius?: number; // corner rounding
};

// An album cover. If there is no image yet, it shows a grey square
// with a music note instead, so layouts never break.
// Used by SongRow (small covers) and SongCard (big covers).
export function CoverImage({ source, size, radius = 6 }: Props) {
  const box = { width: size, height: size, borderRadius: radius };

  if (!source) {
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

  return <Image source={source} style={box} />;
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: colors.glass, // see-through, so the aurora shows
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
