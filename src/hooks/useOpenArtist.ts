import {
  StackActions,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { useCallback } from 'react';

// Returns a function that opens an artist's page, from anywhere in the app.
//
// The Artist page lives at the top level (RootStack), above the tabs. A
// "push" from inside a tab isn't known to the tab's own stack, so React
// Navigation passes it up until the root stack takes it.
// From the full player, the page *replaces* the player instead, so it
// slides away like in Spotify, and back goes to where you were before.
export function useOpenArtist() {
  const navigation = useNavigation();
  const route = useRoute();
  return useCallback(
    (artistId: string) => {
      if (!artistId) return; // some files have no artist filled in
      const action =
        route.name === 'Player'
          ? StackActions.replace('Artist', { artistId })
          : StackActions.push('Artist', { artistId });
      navigation.dispatch(action);
    },
    [navigation, route.name],
  );
}
