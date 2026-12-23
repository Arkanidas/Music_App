import { mapLimit } from '../utils/async';
import { getPlaylists, username } from './library';
import { toPlaylist } from './mappers';
import { request } from './subsonic';

// Sharing playlists with the other users on the same Pi.
//
// Every playlist on Navidrome has a "public" flag, and public playlists show
// up for every user on the server. "Share my playlists" sets that flag on
// all of your own playlists.
const ownPlaylists = async () =>
  (await getPlaylists()).filter(p => toPlaylist(p, username()).editable);

export async function setPlaylistsShared(shared: boolean): Promise<void> {
  const toChange = (await ownPlaylists()).filter(p => !!p.public !== shared);
  await mapLimit(toChange, 4, ({ id }) =>
    request('updatePlaylist', { playlistId: id, public: shared }),
  );
}

// Whether the user's playlists are shared now. null: they have none.
export async function arePlaylistsShared(): Promise<boolean | null> {
  const own = await ownPlaylists();
  return own.length === 0 ? null : own.every(p => p.public);
}
