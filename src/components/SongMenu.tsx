import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ComponentProps, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PlaylistWithSongs } from '../api/library';
import { downloadSong, removeSong } from '../downloads/downloader';
import { useAddToPlaylist } from '../hooks/useAddToPlaylist';
import { useOpenArtist } from '../hooks/useOpenArtist';
import { songDownload, useDownloadsStore } from '../store/downloadsStore';
import { usePlayerStore } from '../store/playerStore';
import { useRecommendationsStore } from '../store/recommendationsStore';
import { useServerStore } from '../store/serverStore';
import { useToastStore } from '../store/toastStore';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { ArtistLink } from './ArtistLink';
import { CoverImage } from './CoverImage';
import {
  MenuAnchor,
  MenuDivider,
  MenuItem,
  MenuList,
  openFromMenu,
  PopupMenu,
} from './PopupMenu';

export type { MenuAnchor };

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  song: Song | null; // the song the menu is for; null = closed
  anchor: MenuAnchor | null;
  onClose: () => void;
  // Adds "Don't recommend this". Only Home shows recommendations, so only
  // Home's menu has it.
  canHide?: boolean;
  // Adds "Remove from playlist", for songs on a playlist page.
  onRemove?: (song: Song) => void;
  // Adds "Download song" / "Remove download". The playlist page it's on.
  playlist?: PlaylistWithSongs;
};

const DOWNLOAD_LABEL = {
  none: 'Download song',
  busy: 'Stop download', // on its way, or waiting for its turn
  done: 'Remove download',
};

// The options menu for one song: a header with the song, then the actions.
export function SongMenu({
  song,
  anchor,
  onClose,
  canHide = false,
  onRemove,
  playlist,
}: Props) {
  const playNext = usePlayerStore(state => state.playNext);
  const addToQueue = usePlayerStore(state => state.addToQueue);
  const showToast = useToastStore(state => state.showToast);
  const dontRecommend = useRecommendationsStore(state => state.dontRecommend);
  const openArtist = useOpenArtist();
  const addToPlaylist = useAddToPlaylist();

  // Keep showing the last song while the menu fades out after closing,
  // otherwise the content would vanish before the animation is done.
  const [shown, setShown] = useState(song);
  if (song && song !== shown) setShown(song);
  const download = useDownloadsStore(state =>
    shown ? songDownload(state, shown.id) : 'none',
  );
  const [shownDownload, setShownDownload] = useState(download);
  if (song && download !== shownDownload) setShownDownload(download);
  if (!shown) return null;

  // Run an action, then close the menu.
  const run = (action?: () => void) => () => {
    action?.();
    onClose();
  };

  // One button that goes back and forth.
  const toggleDownload = (page: PlaylistWithSongs) => {
    const name = shown.title;
    if (download !== 'none') {
      removeSong(shown.id);
      showToast({ name, message: 'has been removed from this phone' });
    } else if (useServerStore.getState().pingMs === null) {
      showToast({ name, message: "can't be downloaded: the Pi is offline" });
    } else {
      downloadSong(shown, page);
      showToast({ name, message: 'is being downloaded' });
    }
  };

  const items: { label: string; icon: IconName; onPress: () => void }[] = [
    {
      label: 'Play next',
      icon: 'skip-next-circle-outline',
      onPress: run(() => {
        playNext(shown);
        showToast({ name: shown.title, message: 'will play next' });
      }),
    },
    {
      label: 'Add to queue',
      icon: 'playlist-plus',
      onPress: run(() => {
        addToQueue(shown);
        showToast({
          name: shown.title,
          message: 'has been added to your queue',
        });
      }),
    },
    // Opens the page for picking playlists.
    {
      label: 'Add to playlist',
      icon: 'plus-box-multiple-outline',
      onPress: run(() => {
        openFromMenu(() => addToPlaylist(shown));
      }),
    },
    {
      label: 'Go to artist',
      icon: 'account-music-outline',
      onPress: run(() => openArtist(shown.artistId)),
    },
  ];

  return (
    <PopupMenu anchor={song ? anchor : null} onClose={onClose}>
      {/* Which song this menu is for. */}
      <View style={styles.header}>
        <CoverImage source={shown.coverArt} size={40} radius={8} />
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {shown.title}
          </Text>
          <ArtistLink
            artistId={shown.artistId}
            name={shown.artist}
            style={styles.headerArtist}
            numberOfLines={1}
            onOpen={onClose}
          />
        </View>
      </View>
      <MenuDivider />

      <MenuList>
        {items.map(item => (
          <MenuItem key={item.label} {...item} />
        ))}
        {playlist && (
          <MenuItem
            label={DOWNLOAD_LABEL[shownDownload]}
            icon={
              shownDownload === 'none'
                ? 'arrow-down-circle-outline'
                : 'close-circle-outline'
            }
            onPress={run(() => toggleDownload(playlist))}
          />
        )}
        {onRemove && (
          <MenuItem
            label="Remove from playlist"
            icon="trash-can-outline"
            danger
            onPress={run(() => onRemove(shown))}
          />
        )}
      </MenuList>

      {/* Set apart at the bottom, in red, because it removes something. */}
      {canHide && (
        <>
          <MenuDivider />
          <MenuList>
            <MenuItem
              label="Don't recommend this"
              icon="cancel"
              danger
              onPress={run(() => dontRecommend(shown.id))}
            />
          </MenuList>
        </>
      )}
    </PopupMenu>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  headerText: {
    flex: 1,
    marginLeft: 10,
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  headerArtist: {
    color: colors.accentLight,
    fontSize: 13,
    marginTop: 1,
  },
});
