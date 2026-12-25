import { SubsonicPlaylist } from './mappers';
import { request } from './subsonic';

// The ids of the songs in a playlist, in order.
export async function fetchPlaylistSongIds(id: string): Promise<string[]> {
  const { playlist } = await request<{ playlist: SubsonicPlaylist }>(
    'getPlaylist',
    { id },
  );
  return (playlist.entry ?? []).map(song => song.id);
}

// Makes a new playlist with these songs and returns it as the server saved it.
export async function createPlaylist(
  name: string,
  songIds: string[],
): Promise<SubsonicPlaylist> {
  const { playlist } = await request<{ playlist: SubsonicPlaylist }>(
    'createPlaylist',
    { name, songId: songIds },
  );
  return playlist;
}

// Changes a playlist's name, or who can see it. What's left out stays as it is.
export async function changePlaylist(
  playlistId: string,
  changes: { name?: string; public?: boolean },
): Promise<void> {
  await request('updatePlaylist', { playlistId, ...changes });
}

export async function deletePlaylist(id: string): Promise<void> {
  await request('deletePlaylist', { id });
}

// Puts several songs last in a playlist, without the ones it already has.
// Returns the ids of all its songs afterwards.
export async function addSongsToPlaylist(
  playlistId: string,
  songIds: string[],
): Promise<string[]> {
  const ids = await fetchPlaylistSongIds(playlistId);
  const missing = songIds.filter(id => !ids.includes(id));
  if (missing.length > 0) {
    await request('updatePlaylist', { playlistId, songIdToAdd: missing });
  }
  return [...ids, ...missing];
}

// Puts a song last in a playlist, or takes it out. The server removes by
// position and doesn't mind doubles, so the playlist is looked up first: to
// find the position, and to not add a song that's already there.
export async function setSongInPlaylist(
  playlistId: string,
  songId: string,
  included: boolean,
): Promise<void> {
  const ids = await fetchPlaylistSongIds(playlistId);
  if (included) {
    if (ids.includes(songId)) return;
    await request('updatePlaylist', { playlistId, songIdToAdd: songId });
  } else {
    const positions = ids.flatMap((id, i) => (id === songId ? [i] : []));
    if (positions.length === 0) return;
    await request('updatePlaylist', {
      playlistId,
      songIndexToRemove: positions,
    });
  }
}
