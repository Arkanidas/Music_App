import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { AddToPlaylistScreen } from '../screens/AddToPlaylistScreen';
import { ArtistScreen } from '../screens/ArtistScreen';
import { PlayerScreen } from '../screens/PlayerScreen';
import { Song } from '../types/music';
import { BottomTabs } from './BottomTabs';
import type { TabParamList } from './BottomTabs';

// The app's top level: all the tabs, the full player, which bursts out of
// the Now Playing pill over them (covering the tab bar), and artist pages.
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Player: undefined;
  // An artist's page, opened from any artist name (see useOpenArtist).
  Artist: { artistId: string };
  // Pick playlists for a song (see useAddToPlaylist). null = nothing playing.
  AddToPlaylist: { song: Song | null };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootStack() {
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
      {/* Animates itself like the player, out of the + or ⋮ button. */}
      <Stack.Screen
        name="AddToPlaylist"
        component={AddToPlaylistScreen}
        options={{ presentation: 'transparentModal', animation: 'none' }}
      />
    </Stack.Navigator>
  );
}
