import { CommonActions, useNavigation } from '@react-navigation/native';
import { useCallback } from 'react';
import { playlistAnchor, Rect } from '../components/BubbleReveal';
import { Song } from '../types/music';

// Returns a function that opens the "Add to playlist" page for a song, from
// anywhere in the app. `from` is where the tapped button is on screen: the
// page grows out of that spot and shrinks back into it.
export function useAddToPlaylist() {
  const navigation = useNavigation();
  return useCallback(
    (song: Song | null, from: Rect) => {
      playlistAnchor.origin = from;
      navigation.dispatch(CommonActions.navigate('AddToPlaylist', { song }));
    },
    [navigation],
  );
}
