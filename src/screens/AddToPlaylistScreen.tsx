import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';
import { BubbleReveal, playlistAnchor } from '../components/BubbleReveal';
import { PlaylistCover } from '../components/PlaylistCover';
import { useBubbleClose } from '../hooks/useBubbleClose';
import { usePillSpace } from '../navigation/GlassTabBar';
import type { RootStackParamList } from '../navigation/RootStack';
import {
  isInPlaylist,
  usePlaylists,
  usePlaylistStore,
} from '../store/playlistStore';
import { useToastStore } from '../store/toastStore';
import { colors } from '../theme/colors';
import { Playlist } from '../types/music';

type Props = NativeStackScreenProps<RootStackParamList, 'AddToPlaylist'>;

const SIDE = 20;

// Pick the playlists a song should be in, like Spotify's "Add to playlist".
// From a song's menu it appears at once; from the + on the Playlists page it
// grows out of the button and shrinks back into it.
//  • At the top, "Already saved in": the playlists that have the song. Below
//    a dashed line, all the others.
//  • A ⊕ adds the song, and turns into a check mark. Tapping a check mark
//    takes the song out again. Nothing is saved until "Done".
//  • Cancel or the back gesture closes the page without saving.
export function AddToPlaylistScreen({ navigation, route }: Props) {
  const { song, grow } = route.params;
  const insets = useSafeAreaInsets();
  const pillSpace = usePillSpace();
  const { closing, onClosed } = useBubbleClose(grow);
  const showToast = useToastStore(state => state.showToast);
  const allPlaylists = usePlaylists();

  // The playlists the user may change: Liked Songs first, then the most
  // recently changed. Sorted once, when the
  // page opens, so rows don't jump around while it closes after saving.
  const [playlists] = useState(() =>
    allPlaylists
      .filter(playlist => playlist.editable)
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) ||
          b.changed.localeCompare(a.changed),
      ),
  );

  // The playlists that had the song when the page opened…
  const [before] = useState(
    () =>
      new Set(
        song
          ? playlists.filter(p => isInPlaylist(p.id, song.id)).map(p => p.id)
          : [],
      ),
  );
  // …and the ones that are ticked now.
  const [ticked, setTicked] = useState(before);

  // The two parts of the list. They follow how it was when the page opened,
  // so a row stays where it is when you tap it.
  const sections = useMemo(
    () => [
      { key: 'saved', data: playlists.filter(p => before.has(p.id)) },
      { key: 'others', data: playlists.filter(p => !before.has(p.id)) },
    ],
    [playlists, before],
  );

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

  const page = (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={[colors.backgroundTop, colors.background]}
        locations={[0, 0.6]}
        style={StyleSheet.absoluteFill}
      />

      {/* ── Top bar: Cancel, the title, Done ── */}
      <View style={styles.topBar}>
        <View style={styles.topBarSide}>
          <Pressable
            onPress={navigation.goBack}
            hitSlop={12}
            style={({ pressed }) => pressed && styles.pressed}
            accessibilityRole="button"
          >
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
        </View>
        <Text style={styles.heading}>Add to playlist</Text>
        {/* Done is dimmed until something is different. */}
        <View style={[styles.topBarSide, styles.topBarRight]}>
          {song && (
            <Pressable
              onPress={save}
              disabled={!hasChanges}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityState={{ disabled: !hasChanges }}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Text style={[styles.done, !hasChanges && styles.doneOff]}>
                Done
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {!song ? (
        <Text style={styles.empty}>
          Play a song first, then you can add it to your playlists here.
        </Text>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={playlist => playlist.id}
          extraData={ticked} // redraw the rows when the marks change
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingBottom: pillSpace }}
          showsVerticalScrollIndicator={false}
          renderSectionHeader={({ section }) =>
            section.key === 'saved' ? (
              <Text style={styles.label}>Already saved in</Text>
            ) : (
              <DashedLine />
            )
          }
          renderItem={({ item }) => (
            <PlaylistChoice
              playlist={item}
              selected={ticked.has(item.id)}
              onPress={() => toggle(item.id)}
            />
          )}
        />
      )}
    </View>
  );

  return grow ? (
    <BubbleReveal closing={closing} onClosed={onClosed} anchor={playlistAnchor}>
      {page}
    </BubbleReveal>
  ) : (
    page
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

// The faint line between the two sections. Drawn with SVG, because Android
// doesn't draw a dashed border on just one side of a view.
function DashedLine() {
  return (
    <Svg height={1} width="100%" style={styles.line}>
      <Line
        x1="0"
        y1="0.5"
        x2="100%"
        y2="0.5"
        stroke="rgba(255, 255, 255, 0.22)"
        strokeWidth={1}
        strokeDasharray={[6, 6]}
      />
    </Svg>
  );
}

// One playlist, with ⊕ on the right, or a check mark once it's chosen.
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
      <MaterialCommunityIcons
        name={selected ? 'check-circle' : 'plus-circle-outline'}
        size={28}
        color={selected ? colors.accent : colors.textSecondary}
      />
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
    paddingHorizontal: SIDE,
  },
  // Both sides are equally wide, so the title is exactly centred.
  topBarSide: {
    flex: 1,
    alignItems: 'flex-start',
  },
  topBarRight: {
    alignItems: 'flex-end',
  },
  cancel: {
    color: colors.textSecondary,
    fontSize: 16,
    fontWeight: '600',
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
  label: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 6,
    paddingHorizontal: SIDE,
  },
  line: {
    marginVertical: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: SIDE,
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
  done: {
    color: colors.accentLight,
    fontSize: 16,
    fontWeight: '700',
  },
  doneOff: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.6,
  },
});
