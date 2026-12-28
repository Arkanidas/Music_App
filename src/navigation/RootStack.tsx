import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { AddToPlaylistScreen } from '../screens/AddToPlaylistScreen';
import { AddSongsScreen } from '../screens/AddSongsScreen';
import { ArtistScreen } from '../screens/ArtistScreen';
import { ConnectionScreen } from '../screens/ConnectionScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { NewPlaylistScreen } from '../screens/NewPlaylistScreen';
import { PlayerScreen } from '../screens/PlayerScreen';
import { useServerStore } from '../store/serverStore';
import { Song } from '../types/music';
import { BottomTabs } from './BottomTabs';
import type { TabParamList } from './BottomTabs';

// The app's top level: all the tabs, the full player, which bursts out of
// the Now Playing pill over them (covering the tab bar), and artist pages.
export type RootStackParamList = {
  Login: undefined;
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Player: undefined;
  // An artist's page, opened from any artist name (see useOpenArtist).
  Artist: { artistId: string };
  // Pick playlists for a song, from its menu (see useAddToPlaylist).
  AddToPlaylist: { song: Song };
  // Make a playlist, from the + on the Playlists page.
  NewPlaylist: undefined;
  // From a playlist's own menu (see PlaylistMenu).
  AddSongs: { playlistId: string };
  // The Pi's addresses, from its card in Settings.
  Connection: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootStack() {
  const isLoggedIn = useServerStore(state => state.server !== null);

  // Not logged in: the login page is the only page there is. As soon as
  // that changes, React Navigation swaps it for the app (and back).
  if (!isLoggedIn) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={BottomTabs} />
      <Stack.Screen
        name="Player"
        component={PlayerScreen}
        options={{
          // No built-in animation and a see-through background: the page
          // animates itself, growing out of the pill like a bubble while
          // the app stays visible behind it (see BubbleReveal.tsx).
          presentation: 'transparentModal',
          animation: 'none',
        }}
      />
      <Stack.Screen
        name="Artist"
        component={ArtistScreen}
        options={{ animation: 'slide_from_right' }}
      />
      {/* These open with the same quick fade as the search page. */}
      <Stack.Screen
        name="AddToPlaylist"
        component={AddToPlaylistScreen}
        options={{ presentation: 'transparentModal', animation: 'fade' }}
      />
      <Stack.Screen
        name="NewPlaylist"
        component={NewPlaylistScreen}
        options={{ presentation: 'transparentModal', animation: 'fade' }}
      />
      <Stack.Screen
        name="AddSongs"
        component={AddSongsScreen}
        options={{ presentation: 'transparentModal', animation: 'fade' }}
      />
      <Stack.Screen
        name="Connection"
        component={ConnectionScreen}
        options={{ presentation: 'transparentModal', animation: 'fade' }}
      />
    </Stack.Navigator>
  );
}
