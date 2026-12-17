import { StyleSheet, View } from 'react-native';

type Props = {
  lit: number; // how many of the 4 bars are coloured
  color: string;
  height?: number; // of the tallest bar
};

const BAR_WIDTH = 5;

// Four bars of rising height, like a phone's signal icon. The first `lit`
// bars are coloured, the rest are dim.
export function SignalBars({ lit, color, height = 22 }: Props) {
  return (
    <View style={[styles.row, { height }]}>
      {[1, 2, 3, 4].map(bar => (
        <View
          key={bar}
          style={[
            styles.bar,
            { height: height * (0.25 + bar * 0.1875) }, // 44%, 63%, 81%, 100%
            bar <= lit ? { backgroundColor: color } : styles.dim,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end', // bars stand on the same line
    gap: 3,
  },
  bar: {
    width: BAR_WIDTH,
    borderRadius: BAR_WIDTH / 2,
  },
  dim: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
});
