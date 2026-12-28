/**
 * @format
 */

import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { loadLibrary } from './src/api/session';
import { NowPlayingDock } from './src/components/NowPlayingDock';
import { watchOutsideTaps } from './src/components/NowPlayingPill';
import { Toast } from './src/components/Toast';
import { connectNavigation, updateOpenPage } from './src/navigation/openPage';
import { RootStack } from './src/navigation/RootStack';
import { startDownloader } from './src/downloads/downloader';
import { useServerPing } from './src/hooks/useServerPing';
import { startAudioEngine } from './src/player/audioEngine';
import { useServerStore } from './src/store/serverStore';
import { OwnBlurTarget } from './src/theme/BlurTarget';
import { colors } from './src/theme/colors';
import { runOnce } from './src/utils/windows';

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

// One of each, also when Android has two windows of the app for a moment.
const runAudioEngine = runOnce(startAudioEngine);
const runDownloader = runOnce(startDownloader);

function App() {
  // Refreshes everything from the Pi: on start-up, after logging in, when the
  // Pi is reachable again after being offline, and at another address.
  const user = useServerStore(state => state.server?.token);
  const address = useServerStore(state => state.server?.address);
  const isOffline = useServerStore(state => state.pingMs === null);
  useEffect(() => {
    if (user && !isOffline) loadLibrary();
  }, [user, address, isOffline]);
  // Measures the ping to the Pi now, every 30 s and on returning to the app.
  useServerPing();
  // Plays whatever the player store says (see player/audioEngine.ts).
  useEffect(runAudioEngine, []);
  // Downloads the playlists you want on this phone, and keeps them up to date.
  useEffect(runDownloader, []);
  // Lets the pill, which is outside the pages, open the player.
  const [navigator] = useState(connectNavigation);
  // Everything the Now Playing pill's frosted glass can blur: all the pages.
  const pages = useRef<ComponentRef<typeof View>>(null);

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
        <OwnBlurTarget targetRef={pages}>
          <NavigationContainer
            ref={navigator}
            theme={navTheme}
            // Keep track of the open page, for the pill.
            onReady={updateOpenPage}
            onStateChange={updateOpenPage}
          >
            <RootStack />
          </NavigationContainer>
        </OwnBlurTarget>
        {/* The Now Playing pill, above every page (except the queue). */}
        <NowPlayingDock blurTarget={pages} />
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
