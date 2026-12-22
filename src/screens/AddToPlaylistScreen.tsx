import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BubbleReveal, playlistAnchor } from '../components/BubbleReveal';
import { CoverImage } from '../components/CoverImage';
import { PlaylistCover } from '../components/PlaylistCover';
import { useBubbleClose } from '../hooks/useBubbleClose';
import type { RootStackParamList } from '../navigation/RootStack';
import {
  playlistSongIds,
  usePlaylists,
  usePlaylistStore,
} from '../store/playlistStore';
import { useToastStore } from '../store/toastStore';
import { colors } from '../theme/colors';
import { Playlist } from '../types/music';

type Props = NativeStackScreenProps<RootStackParamList, 'AddToPlaylist'>;

const SIDE = 20;

// Pick the playlists a song should be in, like Spotify's "Add to playlist".
// It grows out of the button that opened it (the + on the Playlists page, or
// a song's ⋮) and shrinks back into it.
//  • Playlists that already have the song start out ticked.
//  • Tapping a row ticks or unticks it; nothing is saved until "Done".
//  • ✕ or the back gesture closes the page without saving.
export function AddToPlaylistScreen({ navigation, route }: Props) {
  const { song } = route.params;
  const insets = useSafeAreaInsets();
  const { closing, onClosed } = useBubbleClose();
  const showToast = useToastStore(state => state.showToast);
  const allPlaylists = usePlaylists();

  // Liked Songs first, then the most recently changed. Sorted once, when the
  // page opens, so rows don't jump around while it closes after saving.
  const [playlists] = useState(() =>
    [...allPlaylists].sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.changed.localeCompare(a.changed),
    ),
  );

  // The playlists that had the song when the page opened…
  const [before] = useState(() => {
    const { edits } = usePlaylistStore.getState();
    return new Set(
      song
        ? playlists
            .filter(p => playlistSongIds(edits, p.id).includes(song.id))
            .map(p => p.id)
        : [],
    );
  });
  // …and the ones that are ticked now.
  const [ticked, setTicked] = useState(before);

  const toggle = (id: string) =>
    setTicked(old => {
      const next = new Set(old); // copy, never change state in place
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // Only what's different from the start gets saved.
  const { added, removed } = useMemo(
    () => ({
      added: playlists.filter(p => ticked.has(p.id) && !before.has(p.id)),
      removed: playlists.filter(p => !ticked.has(p.id) && before.has(p.id)),
    }),
    [playlists, ticked, before],
  );
  const hasChanges = added.length + removed.length > 0;

  const save = () => {
    if (!song || closing) return;
    const { setSong } = usePlaylistStore.getState();
    added.forEach(p => setSong(p.id, song.id, true));
    removed.forEach(p => setSong(p.id, song.id, false));
    if (hasChanges) {
      showToast({ name: song.title, ...describe(added, removed) });
    }
    navigation.goBack();
  };

  return (
    <BubbleReveal closing={closing} onClosed={onClosed} anchor={playlistAnchor}>
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <LinearGradient
          colors={[colors.backgroundTop, colors.background]}
          locations={[0, 0.6]}
          style={StyleSheet.absoluteFill}
        />

        {/* ── Top bar: ✕ and the title ── */}
        <View style={styles.topBar}>
          <Pressable
            onPress={navigation.goBack}
            hitSlop={8}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Close without saving"
          >
            <MaterialCommunityIcons
              name="close"
              size={22}
              color={colors.textPrimary}
            />
          </Pressable>
          <Text style={styles.heading}>Add to playlist</Text>
          {/* As wide as ✕, so the title is exactly centred. */}
          <View style={styles.topBarSpace} />
        </View>

        {!song ? (
          <Text style={styles.empty}>
            Play a song first, then you can add it to your playlists here.
          </Text>
        ) : (
          <>
            {/* ── The song being added ── */}
            <View style={styles.song}>
              <CoverImage source={song.coverArt} size={52} radius={12} />
              <View style={styles.rowText}>
                <Text style={styles.name} numberOfLines={1}>
                  {song.title}
                </Text>
                <Text style={styles.detail} numberOfLines={1}>
                  {song.artist}
                </Text>
              </View>
            </View>

            {/* ── The playlists ── */}
            <FlatList
              data={playlists}
              keyExtractor={playlist => playlist.id}
              extraData={ticked} // redraw the rows when the ticks change
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <PlaylistChoice
                  playlist={item}
                  selected={ticked.has(item.id)}
                  onPress={() => toggle(item.id)}
                />
              )}
            />

            {/* ── Done ── dimmed until something is different. */}
            <View
              style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}
            >
              <Pressable
                onPress={save}
                disabled={!hasChanges}
                accessibilityRole="button"
                accessibilityState={{ disabled: !hasChanges }}
                style={({ pressed }) => [
                  styles.done,
                  !hasChanges && styles.doneOff,
                  pressed && styles.pressed,
                ]}
              >
                <LinearGradient
                  colors={[colors.accent, colors.accentDeep]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <Text style={styles.doneText}>Done</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </BubbleReveal>
  );
}

// The toast's text after the song's name, for what was changed.
function describe(added: Playlist[], removed: Playlist[]) {
  if (added.length > 0 && removed.length > 0) {
    return { message: 'has been updated in your playlists' };
  }
  const list = added.length > 0 ? added : removed;
  const verb = added.length > 0 ? 'added to' : 'removed from';
  return list.length === 1
    ? { message: `has been ${verb}`, target: list[0].name }
    : { message: `has been ${verb} ${list.length} playlists` };
}

// One playlist, with a round tick box on the right.
function PlaylistChoice({
  playlist,
  selected,
  onPress,
}: {
  playlist: Playlist;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={playlist.name}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <PlaylistCover playlist={playlist} size={52} radius={10} />
      <View style={styles.rowText}>
        <Text style={styles.name} numberOfLines={1}>
          {playlist.name}
        </Text>
        <Text style={styles.detail}>
          {playlist.songCount} {playlist.songCount === 1 ? 'song' : 'songs'}
        </Text>
      </View>
      <View style={[styles.tick, selected && styles.tickOn]}>
        {selected && (
          <MaterialCommunityIcons
            name="check"
            size={17}
            color={colors.textPrimary}
          />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIDE,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  topBarSpace: {
    width: 40,
  },
  heading: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 120,
    paddingHorizontal: 40,
  },
  song: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SIDE,
    marginTop: 8,
    marginBottom: 8,
    padding: 10,
    borderRadius: 20,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  list: {
    paddingHorizontal: SIDE,
    paddingBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  rowText: {
    flex: 1,
    marginHorizontal: 14,
  },
  name: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  detail: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  tick: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: SIDE,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  done: {
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneOff: {
    opacity: 0.35,
  },
  doneText: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.6,
  },
});
