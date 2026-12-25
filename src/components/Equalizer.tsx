import { Animated, StyleSheet, View } from 'react-native';
import { useEqualizer } from '../hooks/useEqualizer';
import { colors } from '../theme/colors';

// Four little bars that move with the music, and rest while it's paused. In the
// Now Playing pill, and beside the playing song's name on a playlist page.
export function Equalizer({
  isPlaying,
  songId,
  height = 18,
}: {
  isPlaying: boolean;
  songId: string;
  height?: number; // of a bar at its tallest
}) {
  const levels = useEqualizer(isPlaying, songId);
  return (
    <View style={[styles.eq, { height }]}>
      {levels.map((level, i) => (
        // Each bar is full height and squashed from the bottom (scaleY),
        // which the phone can animate without involving JavaScript.
        <Animated.View
          key={i}
          style={[styles.eqBar, { height, transform: [{ scaleY: level }] }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  eq: {
    width: 18,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  eqBar: {
    width: 3,
    borderRadius: 1.5,
    backgroundColor: colors.accentLight,
    transformOrigin: 'bottom', // squash towards the bottom, not the middle
  },
});
