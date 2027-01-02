import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PlaylistView } from '../components/PlaylistView';
import { usePlaylist } from '../hooks/usePlaylist';
import { useTabBarSpace } from '../navigation/GlassTabBar';
import type { PlaylistsStackParamList } from '../navigation/PlaylistsStack';
import { usePlayerStore } from '../store/playerStore';
import { usePlaylistStore } from '../store/playlistStore';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<PlaylistsStackParamList, 'Playlist'>;

// The page for one playlist. It gets only the playlist id from navigation
// and loads the playlist itself. PlaylistView draws it.
export function PlaylistScreen({ route, navigation }: Props) {
  const { playlistId } = route.params;
  const tabBarSpace = useTabBarSpace();
  const { playlist: loaded, loading, error } = usePlaylist(playlistId);
  // The name and the public setting come from the list of playlists, so a
  // change shows here at once, without loading all the songs again.
  const listed = usePlaylistStore(state =>
    state.list.find(p => p.id === playlistId),
  );
  const playlist = useMemo(
    () =>
      loaded && listed
        ? { ...loaded, name: listed.name, isPublic: listed.isPublic }
        : loaded,
    [loaded, listed],
  );

  // Plays this playlist, from one song or (without index) from the top;
  // with shuffle on, from a random song.
  const onPlay = useCallback(
    (index?: number) => {
      if (!playlist) return;
      usePlayerStore
        .getState()
        .playPlaylist(playlist.songs, playlist.id, index);
      usePlaylistStore.getState().countPlay(playlist.id); // for "Most used"
    },
    [playlist],
  );

  if (loading || !playlist) {
    return (
      <View style={styles.center}>
        {loading ? (
          <ActivityIndicator color={colors.accentLight} />
        ) : (
          <Text style={styles.message}>
            {error
              ? "Can't reach the Pi. Check your connection."
              : "This playlist couldn't be found."}
          </Text>
        )}
      </View>
    );
  }
  return (
    <PlaylistView
      playlist={playlist}
      bottomSpace={tabBarSpace}
      onPlay={onPlay}
      onBack={navigation.goBack}
      onDeleted={() => {
        // Only if this page is still there: you may have gone back already.
        const { routes } = navigation.getState();
        if (routes.some(r => r.key === route.key)) navigation.goBack();
      }}
      onEditCover={() =>
        navigation.navigate('EditCover', { playlistId: playlist.id })
      }
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    color: colors.textSecondary,
    fontSize: 15,
  },
});
