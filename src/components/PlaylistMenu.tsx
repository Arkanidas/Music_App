import { CommonActions, useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LIKED_ID } from '../api/library';
import { usePlaylistStore } from '../store/playlistStore';
import { useToastStore } from '../store/toastStore';
import { colors } from '../theme/colors';
import { Playlist } from '../types/music';
import {
  MenuAnchor,
  MenuDivider,
  MenuItem,
  MenuList,
  openFromMenu,
  PopupMenu,
} from './PopupMenu';

type Props = {
  playlist: Playlist;
  anchor: MenuAnchor | null; // where the ⋮ button is; null = closed
  onClose: () => void;
  onDeleted: () => void; // the playlist is gone from the Pi
};

// The menu of a whole playlist, behind the ⋮ in its top corner. (Its name and
// cover are changed with the pen on the cover.) "Delete playlist" first turns the menu into a question,
// because deleting can't be undone.
export function PlaylistMenu({ playlist, anchor, onClose, onDeleted }: Props) {
  const navigation = useNavigation();
  const [asking, setAsking] = useState(false);
  const { id, name, isPublic } = playlist;
  // Liked Songs isn't a real playlist on the Pi: it can't be shared or deleted.
  const isLiked = id === LIKED_ID;

  // It always opens with the actions, never with the question.
  const [wasOpen, setWasOpen] = useState(false);
  if ((anchor !== null) !== wasOpen) {
    setWasOpen(anchor !== null);
    if (anchor) setAsking(false);
  }

  const addSongs = () => {
    onClose();
    openFromMenu(() =>
      navigation.dispatch(
        CommonActions.navigate('AddSongs', { playlistId: id }),
      ),
    );
  };

  const remove = () => {
    onClose();
    const { showToast } = useToastStore.getState();
    usePlaylistStore
      .getState()
      .remove(id)
      .then(() => {
        showToast({ name, message: 'has been deleted' });
        onDeleted();
      })
      .catch(() => showToast({ name, message: "couldn't be deleted" }));
  };

  return (
    <PopupMenu anchor={anchor} onClose={onClose}>
      {asking ? (
        <View style={styles.question}>
          <Text style={styles.questionTitle}>Delete “{name}”?</Text>
          <Text style={styles.questionText}>
            This can't be undone. The songs stay on your Pi.
          </Text>
          <View style={styles.buttons}>
            <QuestionButton label="Cancel" onPress={onClose} />
            <QuestionButton label="Delete" onPress={remove} danger />
          </View>
        </View>
      ) : (
        <>
          <MenuList>
            <MenuItem
              label="Add songs"
              icon="playlist-plus"
              onPress={addSongs}
            />
            {!isLiked && (
              <MenuItem
                label={isPublic ? 'Make private' : 'Make public'}
                icon={isPublic ? 'lock-outline' : 'earth'}
                onPress={() => {
                  onClose();
                  usePlaylistStore.getState().setPublic(id, !isPublic);
                }}
              />
            )}
          </MenuList>

          {/* Set apart at the bottom, in red, because it removes something. */}
          {!isLiked && (
            <>
              <MenuDivider />
              <MenuList>
                <MenuItem
                  label="Delete playlist"
                  icon="trash-can-outline"
                  danger
                  onPress={() => setAsking(true)}
                />
              </MenuList>
            </>
          )}
        </>
      )}
    </PopupMenu>
  );
}

function QuestionButton({
  label,
  onPress,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        danger && styles.buttonDanger,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  question: {
    padding: 14,
  },
  questionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  questionText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  buttons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  button: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  buttonDanger: {
    backgroundColor: colors.remove,
  },
  buttonText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.6,
  },
});
