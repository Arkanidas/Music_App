import { MaterialCommunityIcons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { CardSection } from '../components/CardSection';
import { HomeHeader } from '../components/HomeHeader';
import { albumToCard, songToCard } from '../components/MediaCard';
import { QuickPicks } from '../components/QuickPicks';
import {
  getMockJustReleased,
  getMockQuickPicks,
  getMockRecentlyPlayed,
} from '../data/mockLibrary';
import { USER_NAME } from '../data/mockUser';
import { useServerStore } from '../store/serverStore';
import { useTabBarSpace } from '../navigation/GlassTabBar';
import type { HomeStackParamList } from '../navigation/HomeStack';
import { colors } from '../theme/colors';

// Placeholder data, worked out once when the app loads.
// Later it comes from the listening history and the server.
// .map(songToCard) / .map(albumToCard) turn each Song or Album into the
// CardItem shape the cards show.
const quickPicks = getMockQuickPicks();
const recentlyPlayed = getMockRecentlyPlayed().map(songToCard);
const justReleased = getMockJustReleased().map(albumToCard);

// The props React Navigation gives this screen. `navigation` is typed with
// HomeStackParamList, so navigate('RecentSongs') is checked by TypeScript.
type Props = NativeStackScreenProps<HomeStackParamList, 'HomeMain'>;

export function HomeScreen({ navigation }: Props) {
  // What the user has typed. Later this will filter songs, albums and artists.
  const [query, setQuery] = useState('');

  // The app draws behind the status bar, so push the content down
  // by the status bar's height so the clock doesn't cover the heading.
  const insets = useSafeAreaInsets();
  // Space to leave at the bottom, so the last section isn't hidden
  // behind the floating tab bar.
  const tabBarSpace = useTabBarSpace();
  // Online unless the last ping got no reply. Before the first ping
  // (pingMs undefined) it shows online, so it doesn't flash "offline".
  const isServerOnline = useServerStore(state => state.pingMs !== null);

  return (
    <View style={styles.screen}>
      {/* ScrollView lets the whole page scroll up and down. */}
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: tabBarSpace,
        }}
        keyboardShouldPersistTaps="handled" // taps on rows work while the keyboard is open
      >
        {/* The header and search area have side padding. Quick picks doesn't,
          so its pages can slide all the way to the screen edges. */}
        <View style={styles.searchArea}>
          <View style={styles.header}>
            <HomeHeader name={USER_NAME} isServerOnline={isServerOnline} />
          </View>

          {/* The glass search box: an icon and a text field side by side */}
          <View style={styles.searchBox}>
            <MaterialCommunityIcons
              name="magnify"
              size={24}
              color={colors.searchPlaceholder}
            />
            <TextInput
              style={styles.input}
              value={query} // the field always shows what is in state…
              onChangeText={setQuery} // …and each keystroke updates the state
              placeholder="Search songs"
              placeholderTextColor={colors.searchPlaceholder}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search" // shows "Search" on the keyboard's enter key
              clearButtonMode="while-editing" // iOS only: shows an ⓧ to clear the text
            />
          </View>
        </View>

        <View style={styles.section}>
          <QuickPicks songs={quickPicks} />
        </View>

        <View style={styles.section}>
          <CardSection
            title="Recently played"
            items={recentlyPlayed}
            maxItems={15}
            // Puts the RecentSongs page on top of Home (with a back arrow).
            onSeeAll={() => navigation.navigate('RecentSongs')}
          />
        </View>

        <View style={styles.section}>
          <CardSection
            title="Just released"
            items={justReleased}
            maxItems={9}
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
  input: {
    flex: 1, // take all the space left after the icon
    marginLeft: 8,
    color: colors.searchText,
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 0, // Android adds padding by default; remove it to keep the text centred
  },
});
