import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ComponentRef, memo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { ArtistLink } from './ArtistLink';
import { CoverImage } from './CoverImage';
import type { MenuAnchor } from './SongMenu';

export const PLAYLIST_ROW_HEIGHT = 72;

type Props = {
  song: Song;
  index: number;
  isCurrent: boolean; // this song is the one playing now
  onPress: (index: number) => void;
  onMorePress: (song: Song, anchor: MenuAnchor) => void;
};

// One song on a playlist page. The song that's playing gets a purple title
// and an equalizer icon over its cover, like in Spotify.
// memo: rows only re-render when their own props change, which keeps long
// playlists smooth while scrolling.
export const PlaylistSongRow = memo(function PlaylistSongRowView({
  song,
  index,
  isCurrent,
  onPress,
  onMorePress,
}: Props) {
  const moreRef = useRef<ComponentRef<typeof View>>(null);

  const openMenu = () => {
    moreRef.current?.measureInWindow((x, y, width, height) =>
      onMorePress(song, { x, y, width, height }),
    );
  };

  return (
    <Pressable
      onPress={() => onPress(index)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View>
        <CoverImage source={song.coverArt} size={56} radius={12} />
        {isCurrent && (
          <View style={styles.nowPlaying}>
            <MaterialCommunityIcons
              name="equalizer"
              size={26}
              color={colors.accentLight}
            />
          </View>
        )}
      </View>

      <View style={styles.text}>
        <Text
          style={[styles.title, isCurrent && styles.titleCurrent]}
          numberOfLines={1}
        >
          {song.title}
        </Text>
        <ArtistLink
          artistId={song.artistId}
          name={song.artist}
          style={styles.artist}
          numberOfLines={1}
        />
      </View>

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
  pressed: {
    opacity: 0.6,
  },
  nowPlaying: {
    ...StyleSheet.absoluteFill,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11, 7, 20, 0.55)',
  },
  text: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  title: {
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
