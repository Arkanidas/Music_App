import { ComponentProps, Fragment, useEffect, useRef, useState } from 'react';
import { Animated, Keyboard, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';
import {
  BAR_HEIGHT,
  BOTTOM_GAP,
  PLAYER_GAP,
  SIDE_MARGIN,
} from '../navigation/GlassTabBar';
import { navigationRef, useOpenPage } from '../navigation/openPage';
import { usePlayerStore } from '../store/playerStore';
import { NowPlayingPill } from './NowPlayingPill';

// The only page without the pill: nothing can play yet there. Every other page has it automatically,
// so a new page needs nothing except room at its bottom (usePillSpace or
// useTabBarSpace in GlassTabBar.tsx).
const PAGES_WITHOUT_PILL = ['Login'];

// iOS shows these pages above the whole app, so there the pill needs its own
// layer on top of them. On Android, coming after the pages is enough.
const PAGES_ABOVE_APP = ['AddToPlaylist', 'NewPlaylist', 'AddSongs'];

const KEYBOARD_GAP = 8; // space between the pill and an open keyboard

type Props = Pick<ComponentProps<typeof NowPlayingPill>, 'blurTarget'>;

// Holds the Now Playing pill above every page. There is one pill for the
// whole app, rendered once in App.tsx, so it keeps spinning and stays put
// while pages change underneath it. It rests on the tab bar, glides down to
// the bottom of the screen on pages without one, and moves up out of the
// way of the keyboard.
export function NowPlayingDock({ blurTarget }: Props) {
  const insets = useSafeAreaInsets();
  const { name, hasTabBar, playerOpen } = useOpenPage();
  const hasSong = usePlayerStore(state => state.current !== null);
  const keyboard = useKeyboardHeight();
  const visible = hasSong && name !== '' && !PAGES_WITHOUT_PILL.includes(name);

  const rest =
    insets.bottom + BOTTOM_GAP + (hasTabBar ? BAR_HEIGHT + PLAYER_GAP : 0);
  // Android leaves the strip with the home indicator out of the keyboard's
  // height; iOS includes it.
  const keyboardTop =
    keyboard + (Platform.OS === 'android' ? insets.bottom : 0);
  const target =
    keyboard > 0 ? Math.max(rest, keyboardTop + KEYBOARD_GAP) : rest;

  const bottom = useRef(new Animated.Value(target)).current;
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible && wasVisible.current) {
      Animated.spring(bottom, {
        toValue: target,
        stiffness: 260,
        damping: 28,
        useNativeDriver: false, // `bottom` is layout, which only JS can animate
      }).start();
    } else {
      bottom.setValue(target); // it wasn't there yet: no need to move
    }
    wasVisible.current = visible;
  }, [target, visible, bottom]);

  if (!visible) return null;

  const Layer =
    Platform.OS === 'ios' && PAGES_ABOVE_APP.includes(name)
      ? FullWindowOverlay
      : Fragment;

  return (
    <Layer>
      <Animated.View
        // While the player is open the pill is only invisible, not gone: the
        // player's bubble has to know where to shrink back to.
        style={[styles.dock, { bottom }, playerOpen && styles.hidden]}
        // "box-none": taps next to the pill go to the page.
        pointerEvents={playerOpen ? 'none' : 'box-none'}
      >
        <NowPlayingPill
          onOpenPlayer={() => {
            Keyboard.dismiss();
            navigationRef.navigate('Player');
          }}
          blurTarget={blurTarget}
        />
      </Animated.View>
    </Layer>
  );
}

// How much of the screen's bottom the keyboard covers; 0 when it's closed.
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    // iOS announces the keyboard before it moves, Android only afterwards.
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(
      ios ? 'keyboardWillShow' : 'keyboardDidShow',
      e => setHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(
      ios ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setHeight(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: SIDE_MARGIN,
    right: SIDE_MARGIN,
  },
  hidden: {
    opacity: 0,
  },
});
