import { MaterialCommunityIcons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { CardSection } from '../components/CardSection';
import { HomeHeader } from '../components/HomeHeader';
import { albumToCard, songToCard } from '../components/MediaCard';
import { QuickPicks } from '../components/QuickPicks';
import { checkServer } from '../api/server';
import { loadLibrary } from '../api/session';
import { playSong } from '../player/mainQueue';
import { usePlayAlbum } from '../hooks/usePlayAlbum';
import { useHomeStore } from '../store/homeStore';
import { useServerStore } from '../store/serverStore';
import { useTabBarSpace } from '../navigation/GlassTabBar';
import type { HomeStackParamList } from '../navigation/HomeStack';
import { colors } from '../theme/colors';

// The props React Navigation gives this screen. `navigation` is typed with
// HomeStackParamList, so navigate('RecentSongs') is checked by TypeScript.
type Props = NativeStackScreenProps<HomeStackParamList, 'HomeMain'>;

export function HomeScreen({ navigation }: Props) {
  // The app draws behind the status bar, so push the content down
  // by the status bar's height so the clock doesn't cover the heading.
  const insets = useSafeAreaInsets();
  // Space to leave at the bottom, so the last section isn't hidden
  // behind the floating tab bar.
  const tabBarSpace = useTabBarSpace();
  // Online unless the last ping got no reply. Before the first ping
  // (pingMs undefined) it shows online, so it doesn't flash "offline".
  const isServerOnline = useServerStore(state => state.pingMs !== null);
  const name = useServerStore(state => state.server?.username ?? '');

  // The three sections, loaded from the Pi (see homeStore.ts).
  const quickPicks = useHomeStore(state => state.quickPicks);
  const recentlyPlayed = useHomeStore(state => state.recentlyPlayed);
  const justReleased = useHomeStore(state => state.justReleased);
  const isEmpty =
    quickPicks.length + recentlyPlayed.length + justReleased.length === 0;
  const playAlbum = usePlayAlbum();

  // Pulling the page down loads everything again.
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await loadLibrary();
    setRefreshing(false);
  };

  return (
    <View style={styles.screen}>
      {/* ScrollView lets the whole page scroll up and down. */}
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: tabBarSpace,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            progressViewOffset={insets.top}
            colors={[colors.accent]} // Android
            progressBackgroundColor={colors.surface}
            tintColor={colors.accentLight} // iOS
          />
        }
      >
        {/* The header and search area have side padding. Quick picks doesn't,
          so its pages can slide all the way to the screen edges. */}
        <View style={styles.searchArea}>
          <View style={styles.header}>
            <HomeHeader
              name={name}
              isServerOnline={isServerOnline}
              onRetry={checkServer}
            />
          </View>

          {/* Looks like a search field, but is a button: tapping it opens
              the search page on top of Home, where the typing happens. */}
          <Pressable
            onPress={() => navigation.navigate('Search')}
            accessibilityRole="search"
            accessibilityLabel="Search"
            style={({ pressed }) => [
              styles.searchBox,
              pressed && styles.searchPressed,
            ]}
          >
            <MaterialCommunityIcons
              name="magnify"
              size={24}
              color={colors.searchPlaceholder}
            />
            <Text style={styles.placeholder}>What do you want to hear?</Text>
          </Pressable>
        </View>

        {/* Only the very first time: later the last known songs show. */}
        {isEmpty &&
          (isServerOnline ? (
            <ActivityIndicator color={colors.accentLight} />
          ) : (
            <Text style={styles.message}>
              Can't reach the Pi. Pull down to try again.
            </Text>
          ))}

        <View style={styles.section}>
          <QuickPicks songs={quickPicks} />
        </View>

        <View style={recentlyPlayed.length > 0 && styles.section}>
          <CardSection
            title="Recently played"
            items={recentlyPlayed.map(songToCard)}
            maxItems={15}
            onPress={(_, index) => playSong(recentlyPlayed[index])}
            // Puts the RecentSongs page on top of Home (with a back arrow).
            onSeeAll={() => navigation.navigate('RecentSongs')}
          />
        </View>

        <View style={styles.section}>
          <CardSection
            title="Just released"
            items={justReleased.map(albumToCard)}
            maxItems={9}
            onPress={playAlbum}
            onSeeAll={() => navigation.navigate('JustReleased')}
          />
        </View>
      </ScrollView>

      {/* A dark fade behind the status bar. Content scrolling up fades out
          under the clock instead of overlapping it. pointerEvents="none"
          lets taps pass through to the content below. */}
      <LinearGradient
        colors={['rgba(11,7,20,0.95)', 'rgba(11,7,20,0)']}
        style={[styles.statusFade, { height: insets.top + 24 }]}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1, // no background: the aurora behind the app shows through
  },
  header: {
    marginBottom: 20,
  },
  statusFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  searchArea: {
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  message: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
  },
  section: {
    marginBottom: 28, // space between Quick picks, Recently played, …
  },
  searchBox: {
    flexDirection: 'row', // icon and input next to each other
    alignItems: 'center',
    backgroundColor: colors.searchBackground,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: 16,
    height: 48,
    paddingHorizontal: 12,
  },
  searchPressed: {
    opacity: 0.7,
  },
  placeholder: {
    flex: 1, // take all the space left after the icon
    marginLeft: 8,
    color: colors.searchPlaceholder,
    fontSize: 16,
    fontWeight: '600',
  },
});
