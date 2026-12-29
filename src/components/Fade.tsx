import { ReactNode, useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';

const FADE_MS = 700;

type Props = {
  visible: boolean;
  appear?: boolean; // also fade in the very first time
  onGone?: () => void; // called when it has faded out completely
  children: ReactNode;
};

// A layer over the whole parent that fades in and out as `visible` changes.
export function Fade({ visible, appear = false, onGone, children }: Props) {
  const opacity = useRef(
    new Animated.Value(visible && !appear ? 1 : 0),
  ).current;
  const gone = useRef(onGone);
  gone.current = onGone;

  useEffect(() => {
    const fade = Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: FADE_MS,
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (finished && !visible) gone.current?.();
    });
    return () => fade.stop();
  }, [visible, opacity]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { opacity }]}
    >
      {children}
    </Animated.View>
  );
}
