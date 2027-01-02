import { useServerStore } from '../store/serverStore';
import { Album, Playlist, Song } from '../types/music';
import { mapLimit } from '../utils/async';
import { shuffled } from '../utils/shuffle';
import {
  SubsonicAlbum,
  SubsonicPlaylist,
  SubsonicSong,
  toAlbum,
  toPlaylist,
  toSong,
} from './mappers';
import { NOT_FOUND, request, SubsonicError } from './subsonic';

// Loading albums, playlists and the Home page's songs from the Pi.

// "Liked Songs" isn't a real playlist on the server: it's every song with a
// ♥. The app shows it as a playlist with this id.
export const LIKED_ID = 'liked';

// A playlist together with its songs.
export type PlaylistWithSongs = Playlist & {
  duration: number; // all songs together, in seconds
  songs: Song[];
};

export const username = () => useServerStore.getState().server?.username ?? '';

// ─── Albums ─────────────────────────────────────────────────────────────────

// The server's own form, with the play dates that the app's types leave out.
async function getAlbum(id: string): Promise<SubsonicAlbum> {
  return (await request<{ album: SubsonicAlbum }>('getAlbum', { id })).album;
}

// One album with its songs.
export const fetchAlbum = async (id: string): Promise<Album> =>
  toAlbum(await getAlbum(id));

// Several albums with their songs, 6 at a time.
export const fetchAlbums = (ids: string[]): Promise<Album[]> =>
  mapLimit(ids, 6, fetchAlbum);

// Albums (without songs) that match a text: in their name or their artist's.
export async function searchAlbums(query: string): Promise<SubsonicAlbum[]> {
  const { searchResult3 } = await request<{
    searchResult3?: { album?: SubsonicAlbum[] };
  }>('search3', { query, artistCount: 0, albumCount: 500, songCount: 0 });
  return searchResult3?.album ?? [];
}

// A list of albums (without songs). type: 'recent' = last played, 'frequent'
// = most played, 'byYear' = by release year.
export async function getAlbumList(
  type: 'recent' | 'frequent' | 'byYear',
  size: number,
  more: Record<string, number> = {},
): Promise<SubsonicAlbum[]> {
  const { albumList2 } = await request<{
    albumList2?: { album?: SubsonicAlbum[] };
  }>('getAlbumList2', { type, size, ...more });
  return albumList2?.album ?? [];
}

// ─── Playlists ──────────────────────────────────────────────────────────────

// The user's own playlists and the ones others on the Pi share, as the
// server sends them (with comments and the "public" flag).
export async function getPlaylists(): Promise<SubsonicPlaylist[]> {
  const { playlists } = await request<{
    playlists?: { playlist?: SubsonicPlaylist[] };
  }>('getPlaylists');
  return playlists?.playlist ?? [];
}

// Loads one playlist with its songs. null if no playlist has that id.
export async function fetchPlaylist(
  playlistId: string,
): Promise<PlaylistWithSongs | null> {
  if (playlistId === LIKED_ID) return fetchLikedSongs();
  try {
    const { playlist } = await request<{ playlist: SubsonicPlaylist }>(
      'getPlaylist',
      { id: playlistId },
    );
    return withSongs(
      toPlaylist(playlist, username()),
      (playlist.entry ?? []).map(toSong),
    );
  } catch (error) {
    if (error instanceof SubsonicError && error.code === NOT_FOUND) return null;
    throw error;
  }
}

async function fetchLikedSongs(): Promise<PlaylistWithSongs> {
  const { songs } = await fetchStarred();
  return withSongs(likedPlaylist(songs.length, ''), songs);
}

// Everything the user marked: ♥ songs (newest first) and followed artists.
export async function fetchStarred(): Promise<{
  songs: Song[];
  artistIds: string[];
}> {
  const { starred2 } = await request<{
    starred2?: { song?: SubsonicSong[]; artist?: { id: string }[] };
  }>('getStarred2');
  return {
    songs: [...(starred2?.song ?? [])]
      .sort((a, b) => (b.starred ?? '').localeCompare(a.starred ?? ''))
      .map(toSong),
    artistIds: (starred2?.artist ?? []).map(artist => artist.id),
  };
}

export const likedPlaylist = (
  songCount: number,
  changed: string,
): Playlist => ({
  id: LIKED_ID,
  name: 'Liked Songs',
  owner: username(),
  songCount,
  changed,
  playCount: 0,
  coverArt: null,
  pinned: true,
  isPublic: false,
  editable: true,
});

const withSongs = (playlist: Playlist, songs: Song[]): PlaylistWithSongs => ({
  ...playlist,
  songCount: songs.length,
  duration: songs.reduce((sum, song) => sum + song.duration, 0),
  songs,
});

// ─── Home ───────────────────────────────────────────────────────────────────

// The songs played last, newest first. The API can only list recently played
// *albums*, so this opens those albums and sorts their songs by when each
// one was played.
export async function fetchRecentlyPlayed(): Promise<Song[]> {
  const albums = await getAlbumList('recent', 20);
  const full = await mapLimit(albums, 6, album => getAlbum(album.id));
  return full
    .flatMap(album => album.song ?? [])
    .filter(song => song.played)
    .sort((a, b) => b.played!.localeCompare(a.played!))
    .slice(0, 40)
    .map(toSong);
}

// The newest music on the Pi, by release date.
export async function fetchJustReleased(): Promise<Album[]> {
  const albums = await getAlbumList('byYear', 60, {
    fromYear: new Date().getFullYear() + 1, // from high to low = newest first
    toYear: 0,
  });
  return albums
    .map(toAlbum)
    .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
    .slice(0, 30);
}

// Quick picks: a mix of songs from the albums you play most and random ones
// from the rest of the library. A few more than fit, so there's something to
// fill the gap after "Don't recommend this".
export async function fetchQuickPicks(): Promise<Song[]> {
  const [favourites, random] = await Promise.all([
    getAlbumList('frequent', 8).then(albums =>
      mapLimit(albums, 4, album => getAlbum(album.id)),
    ),
    request<{ randomSongs?: { song?: SubsonicSong[] } }>('getRandomSongs', {
      size: 40,
    }),
  ]);
  const known = favourites
    .flatMap(album => shuffled(album.song ?? []).slice(0, 2))
    .map(toSong);
  const picks = [
    ...shuffled(known).slice(0, 8),
    ...(random.randomSongs?.song ?? []).map(toSong),
  ].slice(0, 28);
  // The same song can be in both lists: keep it once.
  return shuffled([...new Map(picks.map(song => [song.id, song])).values()]);
}
