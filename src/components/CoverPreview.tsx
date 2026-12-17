import { LinearGradient } from 'expo-linear-gradient';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { CoverIcon } from '../data/coverOptions';
import { shiftHex } from '../utils/color';
import { colors } from '../theme/colors';
import { CoverImage } from './CoverImage';

type Props = {
  size: number;
  radius?: number; // corner rounding; 20% of the size if left out
  background: string | null; // hex colour, e.g. "#7A25D0"
  icon: CoverIcon | null;
  // Shown while nothing has been picked yet: the playlist's current cover.
  fallback: ImageSourcePropType | null;
};

// A playlist cover built from a background colour and an icon.
// Until the user picks either, it shows the current cover instead.
export function CoverPreview({
  size,
  radius = size * 0.2,
  background,
  icon,
  fallback,
}: Props) {
  if (!background && !icon) {
    return <CoverImage source={fallback} size={size} radius={radius} />;
  }

  // No background picked yet: the app's purple. The colour is turned into
  // a soft gradient (a little lighter top-left, darker bottom-right), so
  // the cover looks lit instead of flat.
  const base = background ?? colors.accent;
  const stops = [shiftHex(base, 0.14), base, shiftHex(base, -0.22)] as const;

  return (
    <LinearGradient
      colors={stops}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.box, { width: size, height: size, borderRadius: radius }]}
    >
      {/* A soft light at the top, so flat colours look a bit glassy. */}
      <LinearGradient
        colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
      {icon && (
        <Image
          source={icon.source}
          // OpenMoji pictures have empty space around them, so the image is
          // drawn at 65% of the cover: big enough to see clearly, small enough
          // that the 72px images don't look blurry.
          style={{ width: size * 0.65, height: size * 0.65 }}
          resizeMode="contain"
        />
      )}
      <View
        pointerEvents="none"
        style={[styles.border, { borderRadius: radius }]}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  border: {
    ...StyleSheet.absoluteFill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
});
