import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeScreen } from '../screens/HomeScreen';
import { JustReleasedScreen } from '../screens/JustReleasedScreen';
import { RecentSongsScreen } from '../screens/RecentSongsScreen';
import { SearchScreen } from '../screens/SearchScreen';
import { colors } from '../theme/colors';

// The pages inside the Home tab, and the parameters each one takes.
export type HomeStackParamList = {
  HomeMain: undefined;
  RecentSongs: undefined;
  JustReleased: undefined;
  Search: undefined;
};

// A "stack" works like a pile of cards: navigate() puts a new page on top,
// and the back button (or swiping back) takes it off again.
// It sits inside the Home tab, so the bottom tab bar stays visible.
const Stack = createNativeStackNavigator<HomeStackParamList>();

export function HomeStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        // The header floats over the page (headerTransparent) with a
        // see-through dark background, so the aurora still shows behind it.
        headerTransparent: true,
        headerStyle: { backgroundColor: 'rgba(11, 7, 20, 0.75)' },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false, // no line under the header
        // Pages are see-through so the aurora shows behind them.
        contentStyle: { backgroundColor: 'transparent' },
      }}
    >
      {/* The first screen listed is the one shown when the tab opens. */}
      <Stack.Screen
        name="HomeMain"
        component={HomeScreen}
        options={{ headerShown: false }} // Home draws its own "Search" heading
      />
      <Stack.Screen
        name="RecentSongs"
        component={RecentSongsScreen}
        options={{ title: 'Recently played' }}
      />
      <Stack.Screen
        name="JustReleased"
        component={JustReleasedScreen}
        options={{ title: 'Just released' }}
      />
      {/* The search page fades in over Home, like in Spotify. */}
      <Stack.Screen
        name="Search"
        component={SearchScreen}
        options={{ headerShown: false, animation: 'fade' }}
      />
    </Stack.Navigator>
  );
}
