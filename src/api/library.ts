import { allMockSongs, getMockPlaylists } from '../data/mockLibrary';
import { playlistSongIds, usePlaylistStore } from '../store/playlistStore';
import { Playlist, Song } from '../types/music';

// The one place screens get library data from. Right now it answers with
// placeholder data. When the Navidrome connection is added, only the
// insides of these functions change, and every screen keeps working.

// A playlist together with its songs, like Subsonic's getPlaylist returns:
// GET /rest/getPlaylist?id=<id>  →  { playlist: { id, name, owner,
//   songCount, duration, changed, coverArt, entry: [song, song, …] } }
export type PlaylistWithSongs = Playlist & {
  duration: number; // all songs together, in seconds
  songs: Song[];
};

// Loads one playlist by its id. Returns null if no playlist has that id.
// It's async (returns a Promise) because the real version waits for the Pi.
export async function fetchPlaylist(
  playlistId: string,
): Promise<PlaylistWithSongs | null> {
  const playlist = getMockPlaylists().find(p => p.id === playlistId);
  if (!playlist) {
    return null;
  }
  // Its songs, including the ones the user added or removed.
  const byId = new Map(allMockSongs().map(song => [song.id, song]));
  const { edits } = usePlaylistStore.getState();
  const songs = playlistSongIds(edits, playlistId).flatMap(
    id => byId.get(id) ?? [],
  );
  return {
    ...playlist,
    songCount: songs.length,
    duration: songs.reduce((sum, song) => sum + song.duration, 0),
    songs,
  };
}
