import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { CoverImage } from './CoverImage';

// One song to choose. Tapping it (or its +) turns the + into a check mark;
// tapping again undoes that. `locked`: it's in the playlist already, so the
// check mark is grey and can't be tapped.
export function SongChoice({
  song,
  selected,
  locked = false,
  onPress,
}: {
  song: Song;
  selected: boolean;
  locked?: boolean;
  onPress: (id: string) => void;
}) {
  return (
    <Pressable
      onPress={() => onPress(song.id)}
      disabled={locked}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected || locked, disabled: locked }}
      accessibilityLabel={`${song.title}, ${song.artist}`}
      style={({ pressed }) => [styles.song, pressed && styles.pressed]}
    >
      <CoverImage source={song.coverArt} size={48} radius={10} />
      <View style={styles.songText}>
        <Text style={styles.songTitle} numberOfLines={1}>
          {song.title}
        </Text>
        <Text style={styles.songArtist} numberOfLines={1}>
          {song.artist}
        </Text>
      </View>
      <View
        style={[
          styles.plus,
          selected && styles.plusOn,
          locked && styles.plusLocked,
        ]}
      >
        <MaterialCommunityIcons
          name={selected || locked ? 'check' : 'plus'}
          size={20}
          color={colors.textPrimary}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.6,
  },
  song: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },
  songText: {
    flex: 1,
    marginHorizontal: 12,
  },
  songTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  songArtist: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  plus: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  plusOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  plusLocked: {
    opacity: 0.4,
  },
});
