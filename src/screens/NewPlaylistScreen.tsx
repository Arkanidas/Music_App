import { useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';
import { CoverMaker } from '../components/CoverMaker';
import { FormPage } from '../components/FormPage';
import { IconInput } from '../components/IconInput';
import { PlaylistPreview } from '../components/PlaylistPreview';
import { SongChoice } from '../components/SongChoice';
import { QUICK_COLORS } from '../data/coverOptions';
import { useFormSave } from '../hooks/useFormSave';
import { useSuggestions } from '../hooks/useSuggestions';
import { usePillSpace } from '../navigation/GlassTabBar';
import { useCoverStore } from '../store/coverStore';
import { usePlaylistStore } from '../store/playlistStore';
import { colors } from '../theme/colors';

const SIDE = 16;
const HEADPHONES = '1f3a7';

// Make a new playlist: give it a name, a cover and its first songs. Opened
// with the + on the Playlists page. Nothing is made until "Add"; Cancel or the
// back gesture throws it all away.
export function NewPlaylistScreen() {
  const navigation = useNavigation();
  const pillSpace = usePillSpace();
  const songs = useSuggestions();

  const [name, setName] = useState('');
  const [background, setBackground] = useState(QUICK_COLORS[0].hex);
  const [iconId, setIconId] = useState(HEADPHONES);
  // The chosen songs' ids, in the order they were tapped.
  const [chosen, setChosen] = useState<string[]>([]);
  const { saving, save } = useFormSave();

  const canAdd = name.trim() !== '' && !saving;

  const toggle = useCallback(
    (id: string) =>
      setChosen(old =>
        old.includes(id) ? old.filter(other => other !== id) : [...old, id],
      ),
    [],
  );

  const add = () => {
    const title = name.trim();
    save({
      name: title,
      work: async () => {
        const id = await usePlaylistStore.getState().create(title, chosen);
        useCoverStore.getState().saveCover(id, { background, iconId });
      },
      done: 'has been created',
      failed: "couldn't be created on the Pi",
    });
  };

  return (
    <FormPage
      title="New playlist"
      action="Add"
      enabled={canAdd}
      onAction={add}
      onCancel={navigation.goBack}
    >
      {/* Everything below the top bar scrolls together. The part above the
            songs is the list's header. */}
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
          <>
            <PlaylistPreview
              name={name.trim()}
              songCount={chosen.length}
              background={background}
              iconId={iconId}
            />
            <IconInput
              icon="pencil-outline"
              label="Playlist name"
              placeholder="Give your playlist a name"
              value={name}
              onChange={setName}
            />
            <CoverMaker
              background={background}
              iconId={iconId}
              onBackground={setBackground}
              onIcon={setIconId}
            />
            <Text style={styles.section}>Add songs</Text>
          </>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            No suggestions right now. You can add songs later, from the menu
            next to any song.
          </Text>
        }
        renderItem={({ item }) => (
          <SongChoice
            song={item}
            selected={chosen.includes(item.id)}
            onPress={toggle}
          />
        )}
      />
    </FormPage>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SIDE,
    paddingTop: 6,
  },
  // Songs
  section: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 6,
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
});
