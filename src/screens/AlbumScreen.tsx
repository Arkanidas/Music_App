import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { completeAlbum } from '../api/artists';
import type { PlaylistWithSongs } from '../api/library';
import { PlaylistView } from '../components/PlaylistView';
import { albumPageId, updateDownload } from '../downloads/downloader';
import { usePillSpace } from '../navigation/GlassTabBar';
import type { RootStackParamList } from '../navigation/RootStack';
import { playAlbumSongs } from '../player/mainQueue';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'Album'>;

// The page of one album, opened from an artist's Discography. It looks like a
// playlist's page (PlaylistView draws both), without the things you can only
// do with your own playlists. The artist page already has the songs and
// passes them along, so there's nothing to wait for.
export function AlbumScreen({ route, navigation }: Props) {
  const { artist } = route.params;
  const pillSpace = usePillSpace();
  const [album, setAlbum] = useState(route.params.album);

  // Songs on the album that are only by someone else aren't on the artist's
  // page. They're looked up now. Without the Pi, the page stays as it is.
  useEffect(() => {
    let cancelled = false;
    completeAlbum(route.params.album)
      .then(whole => {
        updateDownload(asPlaylist(whole, artist.name));
        if (!cancelled) setAlbum(whole);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [route.params.album, artist.name]);

  const page = useMemo(
    () => asPlaylist(album, artist.name),
    [album, artist.name],
  );
  // Plays the album, and then other songs by the same artist.
  const onPlay = useCallback(
    (index?: number) => {
      playAlbumSongs(page.songs, page.id, artist.id, album.id, index);
    },
    [page, artist.id, album.id],
  );

  return (
    <View style={styles.screen}>
      <PlaylistView
        playlist={page}
        details={album.year ? String(album.year) : undefined}
        bottomSpace={pillSpace + 8}
        onPlay={onPlay}
        onBack={navigation.goBack}
      />
    </View>
  );
}

// The album in the shape of a playlist, for PlaylistView and for downloading.
const asPlaylist = (
  album: Props['route']['params']['album'],
  artistName: string,
): PlaylistWithSongs => ({
  id: albumPageId(album.id),
  name: album.name,
  owner: artistName,
  songCount: album.songCount,
  duration: album.duration,
  songs: album.songs,
  coverArt: album.coverArt,
  changed: '',
  playCount: 0,
  pinned: false,
  isPublic: false,
  editable: false,
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
