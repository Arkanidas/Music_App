import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text } from 'react-native';
import { colors } from '../theme/colors';

type Props = {
  name: string;
  size?: number; // width and height in pixels
};

// The profile picture. Until there is a real photo: a purple gradient
// circle with the first letter of the name. Used on Home and in Library.
export function Avatar({ name, size = 48 }: Props) {
  return (
    <LinearGradient
      colors={[colors.accent, colors.accentDeep]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      {/* The letter scales with the circle. */}
      <Text style={[styles.letter, { fontSize: size * 0.42 }]}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
