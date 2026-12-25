import { CommonActions, useNavigation } from '@react-navigation/native';
import { useCallback } from 'react';
import { Song } from '../types/music';

// Returns a function that opens the "Add to playlist" page for a song, from
// any song's menu.
export function useAddToPlaylist() {
  const navigation = useNavigation();
  return useCallback(
    (song: Song) =>
      navigation.dispatch(CommonActions.navigate('AddToPlaylist', { song })),
    [navigation],
  );
}
