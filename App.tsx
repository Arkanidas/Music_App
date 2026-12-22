/**
 * @format
 */

import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { useEffect } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { watchOutsideTaps } from './src/components/NowPlayingPill';
import { Toast } from './src/components/Toast';
import { RootStack } from './src/navigation/RootStack';
import { usePlaybackClock } from './src/hooks/usePlaybackClock';
import { useServerPing } from './src/hooks/useServerPing';
import { useCoverStore } from './src/store/coverStore';
import { colors } from './src/theme/colors';

// Start from React Navigation's built-in dark theme and swap in our colours.
// The background is transparent so the aurora (drawn inside each tab,
// see BlurTarget.tsx) shows through.
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: 'transparent',
    card: colors.surface,
    border: colors.border,
    primary: colors.accent,
    text: colors.textPrimary,
  },
};

function App() {
  // Once, on start-up: fetch the user's custom playlist covers, so covers
  // saved on another phone show up here too.
  useEffect(() => {
    useCoverStore.getState().loadCovers();
  }, []);
  // Measures the ping to the Pi now, every 30 s and on returning to the app.
  useServerPing();
  // Moves the playing song forward (placeholder until real playback).
  usePlaybackClock();

  return (
    // Measures the notch and home-indicator areas so child components can avoid them.
    <SafeAreaProvider>
      {/* White status bar text (clock, battery) on the dark background */}
      <StatusBar barStyle="light-content" />
      {/* Watches (never blocks) every touch, so a tap outside the Now
          Playing pill can close its controls. */}
      <View
        style={styles.root}
        onTouchStart={watchOutsideTaps.onTouchStart}
        onTouchEnd={watchOutsideTaps.onTouchEnd}
      >
        {/* Keeps track of which screen is open. Every navigator must be inside it. */}
        <NavigationContainer theme={navTheme}>
          <RootStack />
        </NavigationContainer>
        {/* Short messages at the top, like "… has been added to your queue".
            Last, so it's drawn above every page. */}
        <Toast />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});

export default App;
