import { CommonActions, useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { LIKED_ID } from '../api/library';
import { usePlaylistStore } from '../store/playlistStore';
import { useToastStore } from '../store/toastStore';
import { Playlist } from '../types/music';
import {
  DeleteQuestion,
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
// cover are changed with the pen on the cover.) "Delete playlist" first asks
// if you're sure, in a window in the middle, because it can't be undone.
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
    <PopupMenu anchor={anchor && asking ? 'center' : anchor} onClose={onClose}>
      {asking ? (
        <DeleteQuestion
          title={`Delete ${name}?`}
          text={`“${name}” will be removed.\nThis cannot be undone.`}
          onCancel={onClose}
          onConfirm={remove}
        />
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
