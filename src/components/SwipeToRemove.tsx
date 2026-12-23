import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ReactNode, useRef } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  PanResponderGestureState,
  StyleSheet,
  Text,
} from 'react-native';
import { colors } from '../theme/colors';

// The finger must move this far sideways before it counts as a swipe.
const SWIPE_SLOP = 10;
// Let go past this part of the row's width and it's removed.
const REMOVE_AT = 0.35;
// A quick flick also removes it, even when it's short (pixels per ms).
const FLICK_SPEED = 0.6;
const FLICK_MIN_DISTANCE = 30;

type Props = {
  children: ReactNode; // the row
  height: number; // how tall the row is, so it can fold shut
  canSwipe: () => boolean; // asked at the start of every swipe
  onRemoveStart: () => void; // let go: the row is flying away
  onRemoveEnd: () => void; // the row is gone and its space is closed
};

// Makes a row removable by swiping it to the right. The space it leaves
// behind is red, with a bin. The red turns bright (and the phone ticks) from
// the point where letting go removes the row; before that it slides back.
export function SwipeToRemove(props: Props) {
  // How far the row has moved to the right, in pixels.
  const x = useRef(new Animated.Value(0)).current;
  // 0 → 1 when letting go would remove the row.
  const armed = useRef(new Animated.Value(0)).current;
  // Folds the empty space shut at the end.
  const height = useRef(new Animated.Value(props.height)).current;
  const swipe = useRef({ width: 0, armed: false, removing: false }).current;
  // The touch handlers are made once, so they read the latest props here.
  const propsRef = useRef(props);
  propsRef.current = props;

  const setArmed = (on: boolean) => {
    if (swipe.armed === on) return;
    swipe.armed = on;
    if (on)
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.timing(armed, {
      toValue: on ? 1 : 0,
      duration: 120,
      useNativeDriver: true,
    }).start();
  };

  const slideBack = () => {
    setArmed(false);
    Animated.spring(x, {
      toValue: 0,
      damping: 22,
      stiffness: 260,
      overshootClamping: true, // stops at its place instead of going past it
      useNativeDriver: true,
    }).start();
  };

  // Flies out to the right, then the rows below close the gap.
  const flyAway = (from: number, speed: number) => {
    swipe.removing = true;
    setArmed(true);
    propsRef.current.onRemoveStart();
    // Carry on about as fast as the finger went.
    const time = (swipe.width - from) / Math.max(speed, 0.1);
    Animated.timing(x, {
      toValue: swipe.width,
      duration: Math.max(100, Math.min(200, time)),
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      Animated.timing(height, {
        toValue: 0,
        duration: 160,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false, // height can't be animated natively
      }).start(() => propsRef.current.onRemoveEnd());
    });
  };

  const release = (gesture: PanResponderGestureState) => {
    const { dx, vx } = gesture;
    const flicked = vx > FLICK_SPEED && dx > FLICK_MIN_DISTANCE;
    // Moving back to the left when letting go means "never mind".
    const changedMind = vx < -0.2;
    if ((swipe.armed && !changedMind) || flicked) flyAway(dx, vx);
    else slideBack();
  };

  const handlers = useRef(
    PanResponder.create({
      // Only takes over for a clear movement to the right. Everything else
      // still scrolls the list or taps the artist.
      onMoveShouldSetPanResponder: (_event, { dx, dy }) =>
        dx > SWIPE_SLOP &&
        dx > Math.abs(dy) * 1.5 &&
        !swipe.removing &&
        propsRef.current.canSwipe(),
      // Once it's a swipe, the list can't take it back to scroll.
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_event, { dx }) => {
        x.setValue(Math.max(0, dx)); // never to the left
        setArmed(dx > swipe.width * REMOVE_AT);
      },
      onPanResponderRelease: (_event, gesture) => release(gesture),
      onPanResponderTerminate: slideBack,
    }),
  ).current;

  return (
    <Animated.View
      {...handlers.panHandlers}
      style={[styles.clip, { height }]}
      onLayout={event => {
        swipe.width = event.nativeEvent.layout.width;
      }}
    >
      {/* The row, with a red area attached to its left side. That starts
          outside the row and is cut off, so it only shows where the row has
          moved away, and never through the see-through row itself. */}
      <Animated.View style={{ transform: [{ translateX: x }] }}>
        <Animated.View style={styles.red}>
          <Animated.View style={[styles.brightRed, { opacity: armed }]} />
        </Animated.View>
        {props.children}
      </Animated.View>

      {/* The bin and the word stay in place and appear once the row has
          moved out of their way. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bin,
          { height: props.height },
          {
            opacity: x.interpolate({
              inputRange: [44, 64],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
            transform: [
              {
                scale: armed.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.2],
                }),
              },
            ],
          },
        ]}
      >
        <MaterialCommunityIcons
          name="trash-can-outline"
          size={24}
          color={colors.textPrimary}
        />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.label,
          { height: props.height },
          {
            opacity: x.interpolate({
              inputRange: [112, 136],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          },
        ]}
      >
        <Text style={styles.labelText}>Remove</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    borderRadius: 12,
  },
  red: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: '100%', // directly to the left of the row
    width: '100%',
    backgroundColor: colors.removeDim,
  },
  brightRed: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.remove,
  },
  bin: {
    position: 'absolute',
    top: 0,
    left: 18,
    justifyContent: 'center',
  },
  label: {
    position: 'absolute',
    top: 0,
    left: 54,
    justifyContent: 'center',
  },
  labelText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
