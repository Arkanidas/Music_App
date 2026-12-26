import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ComponentRef, memo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAvailable } from '../player/offline';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { ArtistLink } from './ArtistLink';
import { CoverImage } from './CoverImage';
import { Equalizer } from './Equalizer';
import type { MenuAnchor } from './SongMenu';

export const PLAYLIST_ROW_HEIGHT = 72;

type Props = {
  song: Song;
  index: number;
  isCurrent: boolean; // this song is the one playing now…
  isPlaying: boolean; // …and it isn't paused: the equalizer moves
  onPress: (index: number) => void;
  onMorePress: (song: Song, anchor: MenuAnchor) => void;
};

// One song on a playlist page. The song that's playing gets a purple title
// with a moving equalizer to the left of it, like in Spotify. An arrow next to
// the ⋮ means it's on the phone; without the Pi, the other songs are dimmed.
// memo: rows only re-render when their own props change, which keeps long
// playlists smooth while scrolling.
export const PlaylistSongRow = memo(function PlaylistSongRowView({
  song,
  index,
  isCurrent,
  isPlaying,
  onPress,
  onMorePress,
}: Props) {
  const { downloaded, available } = useAvailable(song.id);
  const moreRef = useRef<ComponentRef<typeof View>>(null);

  const openMenu = () => {
    moreRef.current?.measureInWindow((x, y, width, height) =>
      onMorePress(song, { x, y, width, height }),
    );
  };

  return (
    <Pressable
      onPress={() => onPress(index)}
      style={({ pressed }) => [
        styles.row,
        !available && styles.unavailable,
        pressed && styles.pressed,
      ]}
    >
      <CoverImage source={song.coverArt} size={56} radius={12} />

      <View style={styles.text}>
        <View style={styles.titleLine}>
          {isCurrent && (
            <Equalizer isPlaying={isPlaying} songId={song.id} height={14} />
          )}
          <Text
            style={[styles.title, isCurrent && styles.titleCurrent]}
            numberOfLines={1}
          >
            {song.title}
          </Text>
        </View>
        <ArtistLink
          artistId={song.artistId}
          name={song.artist}
          style={styles.artist}
          numberOfLines={1}
        />
      </View>

      {downloaded && (
        <MaterialCommunityIcons
          name="arrow-down-circle"
          size={18}
          color={colors.accent}
          style={styles.downloaded}
          accessibilityLabel="Downloaded"
        />
      )}
      <Pressable
        ref={moreRef}
        onPress={openMenu}
        hitSlop={12}
        style={styles.more}
        accessibilityRole="button"
        accessibilityLabel={`More options for ${song.title}`}
      >
        <MaterialCommunityIcons
          name="dots-vertical"
          size={22}
          color={colors.textSecondary}
        />
      </Pressable>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    height: PLAYLIST_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  // The Pi can't be reached and this song isn't on the phone.
  unavailable: {
    opacity: 0.4,
  },
  downloaded: {
    marginRight: 6,
  },
  pressed: {
    opacity: 0.6,
  },
  text: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flexShrink: 1, // a long name is cut off with "…"
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  titleCurrent: {
    color: colors.accentLight,
  },
  artist: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 2,
  },
  more: {
    paddingHorizontal: 6,
  },
});
