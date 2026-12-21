import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { NowPlayingPill, PILL_HEIGHT } from '../components/NowPlayingPill';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { usePlayerStore } from '../store/playerStore';
import type { RootStackParamList } from './RootStack';
import { useBlurTarget } from '../theme/BlurTarget';
import { colors } from '../theme/colors';

const BAR_HEIGHT = 68;
const SIDE_MARGIN = 12; // gap between the pill and the screen edges
const BOTTOM_GAP = 8; // gap between the pill and the bottom safe area
const INNER_PADDING = 6; // gap between the pill's edge and the bubble
const PLAYER_GAP = 10; // gap between the Now Playing pill and the tab bar

// How much space screens must leave at the bottom so their last item
// isn't hidden behind the floating tab bar, and the Now Playing pill above
// it when a song is loaded. The Queue page has no pill (it has the
// turntable), so it passes { withPlayer: false }.
export function useTabBarSpace({ withPlayer = true } = {}) {
  const insets = useSafeAreaInsets();
  const hasPlayer = usePlayerStore(state => state.current !== null);
  const playerSpace = withPlayer && hasPlayer ? PILL_HEIGHT + PLAYER_GAP : 0;
  return insets.bottom + BOTTOM_GAP + BAR_HEIGHT + 16 + playerSpace;
}

// A soft purple glow under the pill, drawn as an ellipse that fades out.
function Glow({ width }: { width: number }) {
  const height = BAR_HEIGHT * 1.6;
  return (
    <Svg width={width} height={height} style={styles.glow} pointerEvents="none">
      <Defs>
        <RadialGradient id="tabGlow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={colors.accent} stopOpacity={0.45} />
          <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse
        cx={width / 2}
        cy={height / 2}
        rx={width / 2}
        ry={height / 2}
        fill="url(#tabGlow)"
      />
    </Svg>
  );
}

// The floating glass pill that replaces the default tab bar.
// React Navigation calls it with the current `state` (which tab is open),
// `descriptors` (each tab's options) and `navigation` (to switch tabs).
// Pages that cover the whole screen, so the tab bar is hidden on them.
const PAGES_WITHOUT_TAB_BAR = ['EditCover', 'Search'];

export function GlassTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  // The blur target of the open tab (see BlurTarget.tsx).
  const blurTarget = useBlurTarget(state.routes[state.index].key);

  // The pill's width is only known after it is drawn, so we measure it
  // with onLayout and keep it in state.
  const [barWidth, setBarWidth] = useState(0);
  const tabWidth = (barWidth - INNER_PADDING * 2) / state.routes.length;

  // The bubble's horizontal position and its "squish" (horizontal stretch).
  const bubbleX = useRef(new Animated.Value(0)).current;
  const bubbleStretch = useRef(new Animated.Value(1)).current;
  const hasPlacedBubble = useRef(false);

  // The Now Playing pill above the bar.
  const hasSong = usePlayerStore(p => p.current !== null);
  // Not on the Queue page: that page is the player, with its turntable.
  const showPlayer = hasSong && state.routes[state.index].name !== 'Queue';

  useEffect(() => {
    if (barWidth === 0) {
      return; // not measured yet
    }
    const target = state.index * tabWidth;

    // First time: jump straight to the open tab, no animation.
    if (!hasPlacedBubble.current) {
      bubbleX.setValue(target);
      hasPlacedBubble.current = true;
      return;
    }

    // Later: slide with a spring (it overshoots a little and settles),
    // while the bubble stretches and springs back, like a drop of liquid.
    Animated.parallel([
      Animated.spring(bubbleX, {
        toValue: target,
        damping: 16, // lower = more bounce
        stiffness: 170, // higher = faster
        mass: 0.9,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(bubbleStretch, {
          toValue: 1.25,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.spring(bubbleStretch, {
          toValue: 1,
          damping: 10,
          stiffness: 200,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [state.index, tabWidth, barWidth, bubbleX, bubbleStretch]);

  const onLayout = (event: LayoutChangeEvent) =>
    setBarWidth(event.nativeEvent.layout.width);

  // Full-screen pages (like Edit cover) hide the tab bar. This asks the open
  // tab which of its own pages is showing. It comes after all the hooks
  // above, because React needs every hook to run on every render.
  const openPage = getFocusedRouteNameFromRoute(state.routes[state.index]);
  if (openPage && PAGES_WITHOUT_TAB_BAR.includes(openPage)) {
    return null;
  }

  return (
    <View
      style={[styles.wrapper, { bottom: insets.bottom + BOTTOM_GAP }]}
      // "box-none": the wrapper itself ignores taps, its children don't.
      pointerEvents="box-none"
    >
      {showPlayer && (
        <View style={styles.player}>
          <NowPlayingPill
            // The full player lives one level up, over the tabs.
            onOpenPlayer={() =>
              navigation
                .getParent<NativeStackNavigationProp<RootStackParamList>>()
                ?.navigate('Player')
            }
            blurTarget={blurTarget}
          />
        </View>
      )}

      {/* The tab bar and its glow. */}
      <View>
        {barWidth > 0 && <Glow width={barWidth} />}

        <View style={styles.pill} onLayout={onLayout}>
          {/* 1. The frosted glass: blurs whatever is behind the pill. */}
          <BlurView
            style={StyleSheet.absoluteFill}
            tint="dark"
            intensity={40}
            blurMethod="dimezisBlurView" // Android: real blur (iOS ignores this)
            blurTarget={blurTarget}
          />
          {/* 2. A purple tint over the blur, so the bar always looks on-brand. */}
          <View style={[StyleSheet.absoluteFill, styles.tint]} />
          {/* 3. A faint light from the top edge, like light hitting glass. */}
          <LinearGradient
            colors={['rgba(255,255,255,0.14)', 'rgba(255,255,255,0)']}
            style={StyleSheet.absoluteFill}
          />

          {/* 4. The bubble behind the active tab. It is one view that moves,
            not one per tab, which is what makes it slide. */}
          {barWidth > 0 && (
            <Animated.View
              style={[
                styles.bubble,
                {
                  width: tabWidth,
                  transform: [
                    { translateX: bubbleX },
                    { scaleX: bubbleStretch },
                  ],
                },
              ]}
            >
              <LinearGradient
                colors={['rgba(255,255,255,0.22)', 'rgba(168,85,247,0.28)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          )}

          {/* 5. The tab buttons, on top of everything. */}
          <View style={styles.row}>
            {state.routes.map((route, index) => {
              const focused = state.index === index;
              const { options } = descriptors[route.key];
              const color = focused ? colors.textPrimary : colors.textSecondary;
              const label = options.title ?? route.name;

              const onPress = () => {
                // Tell the screen its tab was pressed. A screen can cancel the
                // switch with preventDefault (used later, e.g. scroll to top).
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigation.navigate(route.name, route.params);
                }
              };

              return (
                <Pressable
                  key={route.key}
                  onPress={onPress}
                  style={styles.tab}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={label}
                >
                  {/* The icon comes from the tab's options in BottomTabs.tsx. */}
                  {options.tabBarIcon?.({ focused, color, size: 24 })}
                  <Text style={[styles.label, { color }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    // Floats over the screens instead of pushing them up, so content
    // scrolls behind the glass.
    position: 'absolute',
    left: SIDE_MARGIN,
    right: SIDE_MARGIN,
  },
  player: {
    marginBottom: PLAYER_GAP,
  },
  glow: {
    position: 'absolute',
    top: BAR_HEIGHT * 0.2,
  },
  pill: {
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2, // half the height = fully round ends
    overflow: 'hidden', // clips the blur and bubble to the pill shape
    borderWidth: 1,
    borderColor: colors.glassBorder,
    // Without real blur (old Android), a darker base keeps text readable.
    backgroundColor:
      Platform.OS === 'android' ? 'rgba(20,12,36,0.35)' : undefined,
  },
  tint: {
    backgroundColor: colors.glassPurple,
  },
  bubble: {
    position: 'absolute',
    top: INNER_PADDING,
    bottom: INNER_PADDING,
    left: INNER_PADDING,
    borderRadius: (BAR_HEIGHT - INNER_PADDING * 2) / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: INNER_PADDING,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
});
