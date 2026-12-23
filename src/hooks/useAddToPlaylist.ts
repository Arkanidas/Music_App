import { CommonActions, useNavigation } from '@react-navigation/native';
import { useCallback } from 'react';
import { playlistAnchor, Rect } from '../components/BubbleReveal';
import { Song } from '../types/music';

// Returns a function that opens the "Add to playlist" page for a song, from
// anywhere in the app. Normally it appears at once, with the same quick fade
// as the search page. With `growFrom` (where the tapped button is on screen)
// it grows out of that spot instead, and shrinks back into it.
export function useAddToPlaylist() {
  const navigation = useNavigation();
  return useCallback(
    (song: Song | null, growFrom?: Rect) => {
      playlistAnchor.origin = growFrom ?? null;
      navigation.dispatch(
        CommonActions.navigate('AddToPlaylist', {
          song,
          grow: growFrom !== undefined,
        }),
      );
    },
    [navigation],
  );
}
