import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { Release } from '../api/artists';
import { AddToPlaylistScreen } from '../screens/AddToPlaylistScreen';
import { AddSongsScreen } from '../screens/AddSongsScreen';
import { AlbumScreen } from '../screens/AlbumScreen';
import { ArtistScreen } from '../screens/ArtistScreen';
import { ConnectionScreen } from '../screens/ConnectionScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { NewPlaylistScreen } from '../screens/NewPlaylistScreen';
import { PlayerScreen } from '../screens/PlayerScreen';
import { useServerStore } from '../store/serverStore';
import { Song } from '../types/music';
import { BottomTabs } from './BottomTabs';
import type { TabParamList } from './BottomTabs';

// The app's top level: all the tabs, the full player over them
// (covering the tab bar), and artist pages.
export type RootStackParamList = {
  Login: undefined;
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Player: undefined;
  // An artist's page, opened from any artist name (see useOpenArtist).
  Artist: { artistId: string };
  // An album's page, from an artist's Discography.
  Album: { album: Release; artist: { id: string; name: string } };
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
        // The same quick fade as the pages below.
        options={{ presentation: 'transparentModal', animation: 'fade' }}
      />
      <Stack.Screen
        name="Artist"
        component={ArtistScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="Album"
        component={AlbumScreen}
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
