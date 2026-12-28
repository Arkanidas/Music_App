import { LinearGradient } from 'expo-linear-gradient';
import { Image, StyleSheet } from 'react-native';

// ─── The artist's photo, or a gradient picked from their name ─────────────
const PHOTO_COLORS: [string, string][] = [
  ['#7C3AED', '#1E1036'],
  ['#C026D3', '#2E1065'],
  ['#4F46E5', '#1E1036'],
  ['#DB2777', '#3B0764'],
  ['#0EA5E9', '#312E81'],
  ['#F97316', '#4C1D95'],
];
export function ArtistPhoto({
  name,
  image,
  second = false,
}: {
  name: string;
  image: string | null; // its address
  second?: boolean; // the About photo: the same colours, the other way round
}) {
  const hash = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
  const [light, dark] = PHOTO_COLORS[hash % PHOTO_COLORS.length];
  return (
    <>
      <LinearGradient
        colors={second ? [dark, light] : [light, dark]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* On top of the gradient, which you see while the photo is loading
          and when there isn't one. */}
      {image && (
        <Image source={{ uri: image }} style={StyleSheet.absoluteFill} />
      )}
    </>
  );
}
