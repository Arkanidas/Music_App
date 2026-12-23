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
