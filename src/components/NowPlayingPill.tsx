import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ComponentProps,
  ComponentRef,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  GestureResponderEvent,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useEqualizer } from '../hooks/useEqualizer';
import { usePlayerStore } from '../store/playerStore';
import { colors } from '../theme/colors';
import { shorten } from '../utils/format';
import { bubbleAnchor } from './BubbleReveal';
import { CoverImage } from './CoverImage';
import { ProgressRing } from './ProgressRing';

export const PILL_HEIGHT = 56;
const COVER = 34;
const RING = 40; // the progress ring around the cover, with a small gap
const PAD = 8; // space between the pill's edge and the ring
const HOLD_MS = 350; // holding this long opens the controls
const IDLE_CLOSE_MS = 3000; // the controls close after 3 s untouched
const ORCHID = '#E879F9'; // the border colour while holding

// The song line, "title · artist", is never longer than this.
const MAX_LETTERS = 26;
// The closed pill is always equally wide, whatever the song is called. This is
// the room for the text, at the phone's normal text size.
const TEXT_WIDTH = 129;
const TEXT_EXTRA = 12; // plus this, whatever the text size

// Width of the open pill: exactly its contents, no empty space.
// ring + EQ + divider + ⏮ ⏯ ⏭, with their gaps (see styles below), and the
// 1 px border on both sides.
const OPEN_WIDTH =
  PAD + RING + 10 + 18 + 12 + 1 + 12 + 44 + 8 + 46 + 8 + 44 + PAD + 2;

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  onOpenPlayer: () => void; // a tap opens the full player (PlayerScreen)
  // What the pill's frosted glass blurs (see BlurTarget.tsx).
  blurTarget: ComponentProps<typeof BlurView>['blurTarget'];
};

// ─── Closing the controls with a tap outside the pill ──────────────────────
// The open pill registers itself here, and App.tsx passes every touch in the
// app to watchOutsideTaps. Unlike an invisible layer over the screen, this
// only *watches* touches: they still reach the page, so you can scroll and
// navigate while the controls are open.
//  • A quick tap outside the pill (moved < 10 px, under 300 ms) closes them.
//  • Any other touch (a scroll, a swipe) keeps them open 3 s longer.
let openPill: { close: () => void; keepOpen: () => void } | null = null;
let touchStartedOnPill = false;
let tapStart: { x: number; y: number; time: number } | null = null;

export const watchOutsideTaps = {
  // Touch events travel from the touched view up to the app's root, so by
  // the time this runs, the pill has already marked touches on itself.
  onTouchStart(e: GestureResponderEvent) {
    const onPill = touchStartedOnPill;
    touchStartedOnPill = false;
    tapStart = null;
    if (!openPill || onPill) return;
    const { pageX, pageY } = e.nativeEvent;
    tapStart = { x: pageX, y: pageY, time: Date.now() };
    openPill.keepOpen();
  },
  onTouchEnd(e: GestureResponderEvent) {
    const start = tapStart;
    tapStart = null;
    if (!openPill || !start) return;
    const { pageX, pageY } = e.nativeEvent;
    const moved = Math.hypot(pageX - start.x, pageY - start.y);
    if (moved < 10 && Date.now() - start.time < 300) openPill.close();
    else openPill.keepOpen();
  },
};

// The "Now Playing" pill (NowPlayingDock.tsx puts it on every page), like Spotify's mini player.
//  • Resting: a spinning cover, a moving equalizer, "Now Playing" and the
//    song. A thin violet line around the cover fills up as the song plays.
//  • Tap: opens the player, which bursts out of the pill like a bubble
//    (see BubbleReveal.tsx).
//  • Press and hold: the pill shrinks a little and starts to glow; after
//    350 ms a light vibration, and it grows out to both sides into ⏮ ⏯ ⏭ controls, which close again
//    after 3 s without a touch, or with a quick tap anywhere else. The rest
//    of the app keeps working meanwhile: you can scroll and switch pages
//    with the controls open. A tap on the cover or equalizer still opens
//    the player, so you don't have to wait for the controls to close.
export function NowPlayingPill({ onOpenPlayer, blurTarget }: Props) {
  const current = usePlayerStore(state => state.current);
  const isPlaying = usePlayerStore(state => state.isPlaying);
  const togglePlay = usePlayerStore(state => state.togglePlay);
  const skipNext = usePlayerStore(state => state.skipNext);
  const skipPrevious = usePlayerStore(state => state.skipPrevious);

  // The text size chosen in the phone's settings (1 = normal). The room for
  // the text grows and shrinks along with it.
  const { fontScale } = useWindowDimensions();
  const textWidth = Math.min(TEXT_WIDTH * fontScale, 200) + TEXT_EXTRA;

  const [open, setOpen] = useState(false);
  // The closed pill's natural width, measured, so opening can grow from it.
  const restWidth = useRef(0);

  // ── Animated values ──
  const hold = useRef(new Animated.Value(0)).current; // 0 → 1 while holding (shrink)
  const glow = useRef(new Animated.Value(0)).current; // 0 → 1 while holding (border + glow)
  const width = useRef(new Animated.Value(0)).current; // the pill's width while open
  const title = useRef(new Animated.Value(1)).current; // the text's opacity
  const buttons = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pillRef = useRef<ComponentRef<typeof View>>(null);

  // ── Opening the player ──
  // Finds where the pill is on screen, so the player's bubble can grow out
  // of exactly that spot (and later shrink back into it).
  const measurePill = (
    done: (rect: {
      x: number;
      y: number;
      width: number;
      height: number;
    }) => void,
  ) => {
    if (!pillRef.current) return done({ x: 0, y: 0, width: 0, height: 0 });
    pillRef.current.measureInWindow((x, y, w, h) =>
      done({ x, y, width: w, height: h }),
    );
  };
  useEffect(() => {
    bubbleAnchor.measure = measurePill;
    return () => {
      bubbleAnchor.measure = null;
    };
  });

  const openPlayer = () => {
    measurePill(rect => {
      bubbleAnchor.origin = rect.width > 0 ? rect : null;
      onOpenPlayer();
    });
    // Tapped from the open controls: they close behind the player.
    if (open) close();
  };

  // ── Opening and closing ──
  const restartIdleTimer = () => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(close, IDLE_CLOSE_MS);
  };

  const expand = () => {
    // A short, light tap from the phone's vibration motor, so you can feel
    // the moment the hold turns into controls.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    width.setValue(restWidth.current);
    setOpen(true);
    // Let taps elsewhere in the app close the controls (see watchOutsideTaps).
    openPill = { close, keepOpen: restartIdleTimer };
    releaseHold();
    Animated.parallel([
      // The pill stays centred, so the width springs out to both sides.
      Animated.spring(width, {
        toValue: OPEN_WIDTH,
        stiffness: 380,
        damping: 30,
        useNativeDriver: false, // width is layout, which only JS can animate
      }),
      // The title fades out quickly…
      Animated.timing(title, {
        toValue: 0,
        duration: 120,
        useNativeDriver: true,
      }),
      // …then the three buttons fade in one after another, 40 ms apart.
      Animated.stagger(
        40,
        buttons.map(button =>
          Animated.timing(button, {
            toValue: 1,
            duration: 180,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ),
      ),
    ]).start();
    restartIdleTimer();
  };

  function close() {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = null;
    openPill = null;
    // The reverse: the buttons fade out while the title fades back in
    // (200 ms, so the pill is never empty), and the width springs back.
    Animated.parallel([
      ...buttons.map(button =>
        Animated.timing(button, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        }),
      ),
      Animated.timing(title, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(width, {
        toValue: restWidth.current,
        stiffness: 380,
        damping: 30,
        useNativeDriver: false,
      }),
    ]).start(() => setOpen(false));
  }

  // ── Holding ──
  const startHold = () => {
    Animated.parallel([
      Animated.timing(hold, {
        toValue: 1,
        duration: HOLD_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(glow, {
        toValue: 1,
        duration: HOLD_MS,
        useNativeDriver: false, // colours can only be animated in JS
      }),
    ]).start();
  };
  function releaseHold() {
    Animated.parallel([
      Animated.spring(hold, {
        toValue: 0,
        damping: 14,
        stiffness: 260,
        useNativeDriver: true,
      }),
      Animated.timing(glow, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }),
    ]).start();
  }

  // Stop the idle timer if the pill goes away while open.
  useEffect(
    () => () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
      openPill = null;
    },
    [],
  );

  // A button in the open pill: does its job and keeps the pill open 3 s more.
  const control = (action: () => void) => () => {
    action();
    restartIdleTimer();
  };

  if (!current) return null;

  const scale = hold.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.95],
  });
  const borderColor = glow.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.glassBorder, ORCHID],
  });

  return (
    <Animated.View
      style={[styles.wrap, { transform: [{ scale }] }]}
      // Marks touches that start on the pill, so they don't count as
      // "outside" (see watchOutsideTaps below).
      onTouchStart={() => {
        touchStartedOnPill = true;
      }}
    >
      {/* The soft glow that builds behind the pill while holding. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.glow, { opacity: glow }]}
      >
        {/* An orchid light fading out towards the edges. */}
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="pillGlow" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0.35" stopColor={ORCHID} stopOpacity={0.55} />
              <Stop offset="1" stopColor={ORCHID} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#pillGlow)" />
        </Svg>
      </Animated.View>

      <Pressable
        onPress={open ? restartIdleTimer : openPlayer}
        onPressIn={open ? undefined : startHold}
        onPressOut={open ? undefined : releaseHold}
        onLongPress={open ? undefined : expand}
        delayLongPress={HOLD_MS}
        accessibilityRole="button"
        accessibilityLabel={`Now playing: ${current.title} by ${current.artist}`}
        accessibilityHint="Opens the player. Hold for play controls."
      >
        <Animated.View
          ref={pillRef}
          onLayout={(e: LayoutChangeEvent) => {
            if (!open) restWidth.current = e.nativeEvent.layout.width;
          }}
          style={[styles.pill, { borderColor }, open && { width }]}
        >
          {/* Frosted glass with a purple tint, like the tab bar. */}
          <BlurView
            style={StyleSheet.absoluteFill}
            tint="dark"
            intensity={40}
            blurMethod="dimezisBlurView"
            blurTarget={blurTarget}
          />
          <LinearGradient
            colors={['rgba(124, 58, 237, 0.45)', 'rgba(60, 24, 110, 0.55)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          {/* The cover and equalizer. While the controls are open they're
              their own button that opens the player (closed, the whole
              pill already does, so this one stays switched off). */}
          <Pressable
            disabled={!open}
            onPress={openPlayer}
            hitSlop={{ top: 8, bottom: 8, left: PAD }}
            style={styles.coverArea}
            accessibilityRole="button"
            accessibilityLabel="Open the player"
          >
            {/* The ring stays still; only the cover inside it spins. */}
            <View style={styles.ring}>
              <ProgressRing size={RING} />
              <SpinningCover isPlaying={isPlaying} source={current.coverArt} />
            </View>
            <Equalizer isPlaying={isPlaying} songId={current.id} />
          </Pressable>

          {/* Closed: the text. While open it fades out underneath the
                buttons (it's taken out of the layout so it can't widen the
                pill). */}
          <Animated.View
            style={[
              styles.text,
              { width: textWidth },
              open && styles.textOverlay,
              { opacity: title },
            ]}
            pointerEvents="none"
          >
            <Text style={styles.nowPlaying} numberOfLines={1}>
              Now Playing
            </Text>
            <Text style={styles.song} numberOfLines={1}>
              {shorten(`${current.title} · ${current.artist}`, MAX_LETTERS)}
            </Text>
          </Animated.View>

          {open && (
            <View style={styles.controls}>
              <Animated.View
                style={[styles.divider, { opacity: buttons[0] }]}
              />
              <ControlButton
                icon="skip-previous"
                label="Previous"
                appear={buttons[0]}
                onPress={control(skipPrevious)}
              />
              <ControlButton
                icon={isPlaying ? 'pause' : 'play'}
                label={isPlaying ? 'Pause' : 'Play'}
                appear={buttons[1]}
                onPress={control(togglePlay)}
                big
              />
              <ControlButton
                icon="skip-next"
                label="Next"
                appear={buttons[2]}
                onPress={control(skipNext)}
              />
            </View>
          )}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

// ─── The cover: turns once every 12 s while playing, stops when paused ──
function SpinningCover({
  isPlaying,
  source,
}: {
  isPlaying: boolean;
  source: ComponentProps<typeof CoverImage>['source'];
}) {
  const turns = useRef(new Animated.Value(0)).current; // 1 = one full turn
  useEffect(() => {
    if (!isPlaying) {
      turns.stopAnimation(); // stays where it is
      return;
    }
    let running = true;
    // One more full turn from wherever it is now, then again, forever.
    const spin = () =>
      turns.stopAnimation(from => {
        if (!running) return;
        Animated.timing(turns, {
          toValue: from + 1,
          duration: 12000,
          easing: Easing.linear,
          useNativeDriver: true,
        }).start(({ finished }) => finished && spin());
      });
    spin();
    return () => {
      running = false;
      turns.stopAnimation();
    };
  }, [isPlaying, turns]);

  const rotate = turns.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  return (
    <Animated.View style={[styles.cover, { transform: [{ rotate }] }]}>
      <CoverImage source={source} size={COVER} radius={COVER / 2} />
    </Animated.View>
  );
}

// ─── The 4 equalizer bars ──────────────────────────────────────────────────
function Equalizer({
  isPlaying,
  songId,
}: {
  isPlaying: boolean;
  songId: string;
}) {
  const levels = useEqualizer(isPlaying, songId);
  return (
    <View style={styles.eq}>
      {levels.map((level, i) => (
        // Each bar is full height and squashed from the bottom (scaleY),
        // which the phone can animate without involving JavaScript.
        <Animated.View
          key={i}
          style={[styles.eqBar, { transform: [{ scaleY: level }] }]}
        />
      ))}
    </View>
  );
}

// ─── One of ⏮ ⏯ ⏭ ─────────────────────────────────────────────────────────
function ControlButton({
  icon,
  label,
  appear,
  onPress,
  big = false,
}: {
  icon: IconName;
  label: string;
  appear: Animated.Value;
  onPress: () => void;
  big?: boolean;
}) {
  // Fades in while sliding a few pixels in from the left.
  const translateX = appear.interpolate({
    inputRange: [0, 1],
    outputRange: [-8, 0],
  });
  return (
    <Animated.View style={{ opacity: appear, transform: [{ translateX }] }}>
      <Pressable
        onPress={onPress}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          big ? styles.bigButton : styles.button,
          pressed && styles.pressed,
        ]}
      >
        {big && (
          <LinearGradient
            colors={[colors.accent, '#8B3DF0']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, styles.bigButtonFill]}
          />
        )}
        <MaterialCommunityIcons
          name={icon}
          size={big ? 28 : 26}
          color={colors.textPrimary}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center', // centred above the tab bar; grows to both sides
    // Shrinking (scale) happens around the middle.
    transformOrigin: 'center',
  },
  // A bit bigger than the pill on every side, so the light spills out.
  glow: {
    position: 'absolute',
    top: -22,
    bottom: -22,
    left: -30,
    right: -30,
  },
  pill: {
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    borderWidth: 1,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: PAD,
    paddingRight: PAD,
    backgroundColor: 'rgba(20, 12, 36, 0.6)',
  },
  coverArea: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ring: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cover: {
    width: COVER,
    height: COVER,
  },
  eq: {
    width: 18,
    height: 18,
    marginLeft: 10,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  eqBar: {
    width: 3,
    height: 18,
    borderRadius: 1.5,
    backgroundColor: colors.accentLight,
    transformOrigin: 'bottom', // squash towards the bottom, not the middle
  },
  text: {
    marginLeft: 10,
  },
  textOverlay: {
    position: 'absolute',
    // Same spot as when it's in the row (its own 10 px margin still applies).
    left: PAD + RING + 10 + 18,
  },
  nowPlaying: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  song: {
    color: colors.textSecondary,
    fontSize: 12,
    letterSpacing: -0.2, // a little tighter, so 26 letters usually fit
    marginTop: 1,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
    gap: 8,
  },
  divider: {
    width: 1,
    height: 24,
    marginRight: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bigButtonFill: {
    borderRadius: 23,
  },
  pressed: {
    opacity: 0.6,
  },
});
