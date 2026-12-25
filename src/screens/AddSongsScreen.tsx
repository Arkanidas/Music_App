import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { FormPage } from '../components/FormPage';
import { IconInput } from '../components/IconInput';
import { SongChoice } from '../components/SongChoice';
import { useFormSave } from '../hooks/useFormSave';
import { useSearch } from '../hooks/useSearch';
import { useSuggestions } from '../hooks/useSuggestions';
import { usePillSpace } from '../navigation/GlassTabBar';
import type { RootStackParamList } from '../navigation/RootStack';
import {
  isInPlaylist,
  usePlaylists,
  usePlaylistStore,
} from '../store/playlistStore';
import { colors } from '../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'AddSongs'>;

// Add songs to the playlist you came from. It starts with suggestions; typing
// searches every song on the Pi. The chosen songs are remembered while you
// search for more, and are added all at once with the purple button.
export function AddSongsScreen({ navigation, route }: Props) {
  const { playlistId } = route.params;
  const pillSpace = usePillSpace();
  const { saving, save } = useFormSave();
  const name =
    usePlaylists().find(p => p.id === playlistId)?.name ?? 'your playlist';

  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  const { results, loading } = useSearch(query);
  const suggestions = useSuggestions();

  // Suggestions the playlist already has are left out. Search results do show
  // them, with a grey check mark, so you can see that they're in.
  const songs = useMemo(
    () =>
      searching
        ? results.flatMap(item => (item.song ? [item.song] : []))
        : suggestions.filter(song => !isInPlaylist(playlistId, song.id)),
    [searching, results, suggestions, playlistId],
  );

  // The chosen songs' ids, in the order they were tapped.
  const [chosen, setChosen] = useState<string[]>([]);
  const toggle = useCallback(
    (id: string) =>
      setChosen(old =>
        old.includes(id) ? old.filter(other => other !== id) : [...old, id],
      ),
    [],
  );

  const count = chosen.length;
  const add = () =>
    save({
      name: `${count} ${count === 1 ? 'song' : 'songs'}`,
      work: () => usePlaylistStore.getState().addSongs(playlistId, chosen),
      done: `${count === 1 ? 'has' : 'have'} been added to ${name}`,
      failed: "couldn't be added on the Pi",
    });

  return (
    <FormPage
      title="Add songs"
      action={count > 0 ? `Add ${count}` : 'Add'}
      enabled={count > 0 && !saving}
      onAction={add}
      onCancel={navigation.goBack}
    >
      <View style={styles.search}>
        <IconInput
          icon="magnify"
          label="Search songs"
          placeholder="Search for a song"
          value={query}
          onChange={setQuery}
        />
      </View>
      <FlatList
        data={songs}
        keyExtractor={song => song.id}
        extraData={chosen} // redraw the rows when a song is chosen
        contentContainerStyle={[
          styles.content,
          { paddingBottom: pillSpace + 8 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag" // scrolling hides the keyboard
        ListHeaderComponent={
          <Text style={styles.heading}>
            {searching ? 'Songs' : 'Suggestions'}
          </Text>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            {!searching
              ? 'Search for a song to add it.'
              : loading
              ? 'Searching…'
              : 'No songs found.'}
          </Text>
        }
        renderItem={({ item }) => (
          <SongChoice
            song={item}
            selected={chosen.includes(item.id)}
            locked={isInPlaylist(playlistId, item.id)}
            onPress={toggle}
          />
        )}
      />
    </FormPage>
  );
}

const styles = StyleSheet.create({
  search: {
    paddingHorizontal: 16,
    marginTop: -10, // the field has room above it for other pages
  },
  content: {
    paddingHorizontal: 16,
  },
  heading: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
});
