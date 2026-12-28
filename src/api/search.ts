import { usePlaylistStore } from '../store/playlistStore';
import { Song } from '../types/music';
import { isSeveralArtists } from '../utils/artistNames';
import { SubsonicAlbum, SubsonicSong, toAlbum, toSong } from './mappers';
import { request } from './subsonic';

// Searching the library.

export type SearchKind = 'artist' | 'song' | 'album' | 'playlist';

// One row in the results or in "Recent searches". Every kind is turned
// into this same shape, so the page can show them all in one list.
export type SearchItem = {
  kind: SearchKind;
  id: string;
  title: string; // "Indigo"
  subtitle: string; // the artist or owner: "Luna Okafor" ("" for artists)
  coverArt: string | null;
  song?: Song; // songs carry the whole song, so they can be played
  artistId?: string; // songs and albums: whose they are, for the artist link
};

type SearchAnswer = {
  searchResult3?: {
    artist?: { id: string; name: string; coverArt?: string }[];
    album?: SubsonicAlbum[];
    song?: SubsonicSong[];
  };
};

const MAX_ARTISTS = 20;
// Many of the artists the Pi finds are left out (see isSeveralArtists), so ask
// for a lot more. They're only names, so that isn't slower.
const ASK_ARTISTS = 500;

// The results, in the order the "All" filter shows them. search3 returns
// matching artists, albums and songs in one go. Playlists aren't part of it,
// so those are filtered from the list the app already has.
export async function searchLibrary(query: string): Promise<SearchItem[]> {
  const q = query.trim();
  if (!q) return [];
  const { searchResult3: found } = await request<SearchAnswer>('search3', {
    query: q,
    artistCount: ASK_ARTISTS,
    albumCount: 20,
    songCount: 50,
  });

  const artists: SearchItem[] = (found?.artist ?? [])
    .filter(({ name, coverArt }) => !isSeveralArtists(name, !!coverArt))
    .slice(0, MAX_ARTISTS)
    .map(artist => ({
      kind: 'artist',
      id: artist.id,
      title: artist.name,
      subtitle: '',
      coverArt: artist.coverArt || null,
    }));

  const songs: SearchItem[] = (found?.song ?? []).map(toSong).map(song => ({
    kind: 'song',
    id: song.id,
    title: song.title,
    subtitle: song.artist,
    artistId: song.artistId,
    coverArt: song.coverArt,
    song,
  }));

  const albums: SearchItem[] = (found?.album ?? []).map(toAlbum).map(album => ({
    kind: 'album',
    id: album.id,
    title: album.name,
    subtitle: album.artist,
    artistId: album.artistId,
    coverArt: album.coverArt,
  }));

  const playlists: SearchItem[] = usePlaylistStore
    .getState()
    .list.filter(playlist =>
      playlist.name.toLowerCase().includes(q.toLowerCase()),
    )
    .map(playlist => ({
      kind: 'playlist',
      id: playlist.id,
      title: playlist.name,
      subtitle: playlist.owner,
      coverArt: playlist.coverArt,
    }));

  return [...artists, ...songs, ...albums, ...playlists];
}
