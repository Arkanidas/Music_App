import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Fragment, useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';
import { useToastStore } from '../store/toastStore';
import { colors } from '../theme/colors';

const VISIBLE_MS = 2500; // from appearing until it starts to leave
const ENTER_MS = 260;
const LEAVE_MS = 220;
const HEIGHT = 40;
const TOP_GAP = 6; // space below the status bar

// On iOS the player is presented above the whole app, so the toast needs its
// own layer on top of that. On Android, being last in App.tsx is enough.
const Layer = Platform.OS === 'ios' ? FullWindowOverlay : Fragment;

// A small pill at the top of the screen that confirms something, such as
// "Afterglow has been added to your queue". It slides down from above the
// screen while fading in, stays 2.5 s, and leaves the same way.
// Rendered once, in App.tsx, so it shows over every page.
export function Toast() {
  const toast = useToastStore(state => state.toast);
  const hideToast = useToastStore(state => state.hideToast);
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current; // 0 = above the screen, 1 = in place

  useEffect(() => {
    if (!toast) return;
    // Screen readers read it out, since it disappears by itself.
    AccessibilityInfo.announceForAccessibility(
      `${toast.name} ${toast.message} ${toast.target ?? ''}`,
    );
    // If a toast is already showing, this keeps it in place: only the text
    // changes and the 2.5 s start again.
    Animated.timing(progress, {
      toValue: 1,
      duration: ENTER_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    const timer = setTimeout(() => {
      Animated.timing(progress, {
        toValue: 0,
        duration: LEAVE_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
        // Not finished = a new toast took over, so leave that one alone.
      }).start(({ finished }) => finished && hideToast());
    }, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast, progress, hideToast]);

  if (!toast) return null;

  const top = insets.top + TOP_GAP;
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-(top + HEIGHT), 0],
  });

  return (
    <Layer>
      {/* pointerEvents "none": taps go through to the buttons behind it. */}
      <View style={[styles.wrap, { top }]} pointerEvents="none">
        <Animated.View
          style={[
            styles.toast,
            { opacity: progress, transform: [{ translateY }] },
          ]}
        >
          {/* The same purple as the Now Playing pill, but solid, so the text
              stays readable over any page. */}
          <LinearGradient
            colors={['#4A2391', '#2A1650']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, styles.fill]}
          />
          <View style={styles.check}>
            <MaterialCommunityIcons
              name="check"
              size={14}
              color={colors.textPrimary}
            />
          </View>
          {/* Two texts, so a long song name is shortened and never the
              "has been added to your queue" part. */}
          <Text
            style={styles.name}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {toast.name}
          </Text>
          <Text
            style={styles.message}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {toast.message}
          </Text>
          {toast.target && (
            <Text
              style={[styles.name, styles.target]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {toast.target}
            </Text>
          )}
        </Animated.View>
      </View>
    </Layer>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center', // the pill is only as wide as its text
  },
  toast: {
    height: HEIGHT,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 9,
    paddingRight: 16,
    borderRadius: HEIGHT / 2,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)',
  },
  fill: {
    borderRadius: HEIGHT / 2,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    backgroundColor: colors.accent,
  },
  name: {
    flexShrink: 1,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  target: {
    marginLeft: 4,
  },
  message: {
    marginLeft: 4,
    color: colors.textPrimary,
    fontSize: 13,
  },
});
