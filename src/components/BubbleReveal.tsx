import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { colors } from '../theme/colors';

export type Rect = { x: number; y: number; width: number; height: number };

// ─── Where the bubble starts and ends: the Now Playing pill ────────────────
// The pill fills this in: `origin` is where it was when you tapped it (the
// bubble grows from there), and `measure` finds where it is now (the bubble
// shrinks back into it when the player closes).
export type BubbleAnchor = {
  origin: Rect | null;
  measure: ((done: (rect: Rect) => void) => void) | null;
};
export const bubbleAnchor: BubbleAnchor = { origin: null, measure: null };

// The same for the "Add to playlist" page, which grows out of the + or ⋮
// button that opened it. Those don't change size, so nothing is measured
// again: it shrinks back to where it started.
export const playlistAnchor: BubbleAnchor = { origin: null, measure: null };

const OPEN_MS = 440;
const CLOSE_MS = 300;
const DROPS = 12; // the little droplets that fly off when the bubble pops

type Props = {
  children: ReactNode;
  closing: boolean; // true → shrink back into the pill, then onClosed
  onClosed: () => void;
  anchor?: BubbleAnchor; // what it grows out of; normally the pill
};

// Opens a full page (the player, "Add to playlist") like a bubble bursting
// out of a button. For the player, that button is the pill:
//  1. The pill "pops": a ring of light and a spray of droplets fly outwards
//     from it, with a soft vibration.
//  2. At the same moment the pill itself swells into a big rounded bubble
//     that grows until it fills the screen.
//  3. As it fills the screen, the player fades in inside it (rising from 94%
//     to full size).
// Closing plays it backwards: the player fades out and the bubble shrinks
// back into the pill.
//
// The bubble is a "window": a rounded view that clips what's inside it. The
// player sits inside at its full size and stays still on screen while the
// window around it grows, so it's revealed rather than stretched.
export function BubbleReveal({
  children,
  closing,
  onClosed,
  anchor = bubbleAnchor,
}: Props) {
  const { width: W, height: H } = useWindowDimensions();

  // Where the bubble grows from. If the player was opened some other way,
  // a pill-sized spot above the tab bar.
  const [from, setFrom] = useState<Rect>(
    () =>
      anchor.origin ?? {
        x: (W - 240) / 2,
        y: H - 170,
        width: 240,
        height: 56,
      },
  );

  const grow = useRef(new Animated.Value(0)).current; // 0 = pill, 1 = full screen
  const pop = useRef(new Animated.Value(0)).current; // 0 → 1: ring + droplets

  // ── Opening ──
  useEffect(() => {
    anchor.origin = null; // used up
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
    Animated.parallel([
      Animated.timing(grow, {
        toValue: 1,
        duration: OPEN_MS,
        // Starts fast and settles gently, like a bubble expanding.
        easing: Easing.bezier(0.2, 0.9, 0.25, 1),
        useNativeDriver: false, // size and position are layout: JS only
      }),
      Animated.timing(pop, {
        toValue: 1,
        duration: 560,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [grow, pop, anchor]);

  // ── Closing ──
  useEffect(() => {
    if (!closing) return;
    const shrink = () =>
      Animated.timing(grow, {
        toValue: 0,
        duration: CLOSE_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }).start(() => onClosed());
    // Aim at where the pill is now (it may have changed width since).
    // While the bubble covers the screen, changing `from` doesn't move it.
    if (anchor.measure) {
      anchor.measure(rect => {
        if (rect.width > 0) setFrom(rect);
        shrink();
      });
    } else {
      shrink();
    }
  }, [closing, grow, onClosed, anchor]);

  // ── The window (the bubble) ──
  const left = grow.interpolate({
    inputRange: [0, 1],
    outputRange: [from.x, 0],
  });
  const top = grow.interpolate({
    inputRange: [0, 1],
    outputRange: [from.y, 0],
  });
  const width = grow.interpolate({
    inputRange: [0, 1],
    outputRange: [from.width, W],
  });
  const height = grow.interpolate({
    inputRange: [0, 1],
    outputRange: [from.height, H],
  });
  // Round like the pill, still very round while growing (a bubble), and
  // square once it fills the screen.
  const borderRadius = grow.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [from.height / 2, 120, 0],
  });
  // The player stays put on screen while the window moves over it.
  const contentLeft = grow.interpolate({
    inputRange: [0, 1],
    outputRange: [-from.x, 0],
  });
  const contentTop = grow.interpolate({
    inputRange: [0, 1],
    outputRange: [-from.y, 0],
  });
  // The pill's purple, fading out as the bubble grows.
  const skin = grow.interpolate({
    inputRange: [0, 0.6],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  // The player appears in the second half and grows the last few percent.
  const contentOpacity = grow.interpolate({
    inputRange: [0.45, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const contentScale = grow.interpolate({
    inputRange: [0.45, 1],
    outputRange: [0.94, 1],
    extrapolate: 'clamp',
  });

  const centerX = from.x + from.width / 2;
  const centerY = from.y + from.height / 2;

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[styles.bubble, { left, top, width, height, borderRadius }]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: skin }]}>
          <LinearGradient
            colors={['#7C3AED', '#3C186E']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View
          style={{
            ...styles.content,
            left: contentLeft,
            top: contentTop,
            width: W,
            height: H,
            opacity: contentOpacity,
            transform: [{ scale: contentScale }],
          }}
        >
          {children}
        </Animated.View>
      </Animated.View>

      {/* ── The pop: only when opening ── */}
      {!closing && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* A ring the pill's shape, widening and fading. */}
          <Animated.View
            style={[
              styles.ring,
              {
                left: from.x,
                top: from.y,
                width: from.width,
                height: from.height,
                borderRadius: from.height / 2,
                opacity: pop.interpolate({
                  inputRange: [0, 0.1, 1],
                  outputRange: [0, 0.9, 0],
                }),
                transform: [
                  {
                    scale: pop.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 1.9],
                    }),
                  },
                ],
              },
            ]}
          />
          {/* Droplets flying off the pill's edge in every direction. */}
          {Array.from({ length: DROPS }, (_, i) => {
            const angle = (i / DROPS) * Math.PI * 2;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            // Start on the pill's outline, fly 70–130 px further out
            // (alternating, so they don't form a perfect circle).
            const reach = i % 2 === 0 ? 130 : 80;
            const startX = (cos * from.width) / 2;
            const startY = (sin * from.height) / 2;
            const size = i % 3 === 0 ? 8 : 5;
            return (
              <Animated.View
                key={i}
                style={[
                  styles.drop,
                  {
                    left: centerX - size / 2,
                    top: centerY - size / 2,
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    opacity: pop.interpolate({
                      inputRange: [0, 0.1, 1],
                      outputRange: [0, 1, 0],
                    }),
                    transform: [
                      {
                        translateX: pop.interpolate({
                          inputRange: [0, 1],
                          outputRange: [startX, startX + cos * reach],
                        }),
                      },
                      {
                        translateY: pop.interpolate({
                          inputRange: [0, 1],
                          outputRange: [startY, startY + sin * reach],
                        }),
                      },
                      {
                        scale: pop.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 0.3],
                        }),
                      },
                    ],
                  },
                ]}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    overflow: 'hidden', // clips the player to the bubble's shape
    backgroundColor: colors.background,
  },
  content: {
    position: 'absolute',
  },
  ring: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: colors.accentLight,
  },
  drop: {
    position: 'absolute',
    backgroundColor: colors.accentLight,
  },
});
