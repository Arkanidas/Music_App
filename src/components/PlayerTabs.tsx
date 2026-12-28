import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentProps, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { BlurTargetRef } from '../theme/BlurTarget';
import { colors } from '../theme/colors';

// The panels of the player, in the order of their icons.
export type PlayerTab = 'lyrics' | 'controls' | 'artist';
const TABS: {
  key: PlayerTab;
  label: string; // not shown, but read out by screen readers
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
}[] = [
  { key: 'lyrics', label: 'Lyrics', icon: 'message-text-outline' },
  { key: 'controls', label: 'Controls', icon: 'tune-vertical' },
  { key: 'artist', label: 'Artist', icon: 'account-outline' },
];

const HEIGHT = 64;
const PADDING = 5; // between the bar's edge and the bubble
const REST = 0.65; // how bright the icons of the other tabs are

type Props = {
  selected: PlayerTab;
  onSelect: (tab: PlayerTab) => void;
  backdrop: BlurTargetRef; // what's behind the glass
};

// The bar at the bottom of the player: clear glass with an icon for every
// panel. One bubble sits behind the active icon and slides to the next.
export function PlayerTabs({ selected, onSelect, backdrop }: Props) {
  const [width, setWidth] = useState(0); // measured once it's laid out
  const tabWidth = Math.max(0, (width - PADDING * 2) / TABS.length);
  const index = TABS.findIndex(tab => tab.key === selected);

  // Where the bubble is, counted in tabs: 0 = the first, 1 = the second…
  const position = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    Animated.spring(position, {
      toValue: index,
      damping: 24, // enough to glide in without bouncing
      stiffness: 190,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
  }, [index, position]);

  const translateX = position.interpolate({
    inputRange: [0, 1],
    outputRange: [0, tabWidth],
  });

  return (
    <View
      style={styles.bar}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      {/* The glass: a blur, a little white, and light from the top edge. */}
      <BlurView
        style={StyleSheet.absoluteFill}
        tint="default"
        intensity={10} // low, because it also makes the glass whiter…
        blurReductionFactor={2} // …while this keeps enough blur (Android)
        blurMethod="dimezisBlurView" // Android: real blur (iOS ignores this)
        blurTarget={backdrop}
      />
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0)']}
        style={StyleSheet.absoluteFill}
      />

      {width > 0 && (
        <Animated.View
          style={[
            styles.bubble,
            { width: tabWidth, transform: [{ translateX }] },
          ]}
        />
      )}

      {TABS.map(({ key, label, icon }, i) => (
        <Pressable
          key={key}
          onPress={() => onSelect(key)}
          style={styles.tab}
          accessibilityRole="tab"
          accessibilityLabel={label}
          accessibilityState={{ selected: key === selected }}
        >
          {/* Lights up as the bubble slides under it. */}
          <Animated.View
            style={{
              opacity: position.interpolate({
                inputRange: [i - 1, i, i + 1],
                outputRange: [REST, 1, REST],
                extrapolate: 'clamp',
              }),
            }}
          >
            <MaterialCommunityIcons
              name={icon}
              size={24}
              color={colors.white}
            />
          </Animated.View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: HEIGHT,
    flexDirection: 'row',
    padding: PADDING - 1, // the border takes up the last pixel
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: HEIGHT / 2, // half the height = fully round ends
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  bubble: {
    position: 'absolute',
    top: PADDING - 1,
    bottom: PADDING - 1,
    left: PADDING - 1,
    borderRadius: HEIGHT / 2 - PADDING,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
