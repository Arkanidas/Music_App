import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { EditCoverScreen } from '../screens/EditCoverScreen';
import { PlaylistScreen } from '../screens/PlaylistScreen';
import { PlaylistsScreen } from '../screens/PlaylistsScreen';

// The pages inside the Playlists tab, and the parameters each one takes.
// A playlist page only needs the playlist's id: it loads everything else
// (name, cover, songs) itself, so any screen can open any playlist.
export type PlaylistsStackParamList = {
  PlaylistsMain: undefined;
  Playlist: { playlistId: string };
  EditCover: { playlistId: string };
};

const Stack = createNativeStackNavigator<PlaylistsStackParamList>();

export function PlaylistsStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false, // both pages draw their own top bar
        contentStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Stack.Screen name="PlaylistsMain" component={PlaylistsScreen} />
      <Stack.Screen name="Playlist" component={PlaylistScreen} />
      {/* Slides up from the bottom, like a sheet you finish or cancel. */}
      <Stack.Screen
        name="EditCover"
        component={EditCoverScreen}
        options={{ animation: 'slide_from_bottom' }}
      />
    </Stack.Navigator>
  );
}
