import { ImageSourcePropType } from 'react-native';
import {
  allMockSongs,
  getMockPlaylists,
  mockLibrary,
} from '../data/mockLibrary';
import { Song } from '../types/music';

// Searching the library. Like library.ts, it answers from placeholder data
// for now; only the inside of searchLibrary changes for Navidrome:
//   GET /rest/search3?query=<text>&artistCount=20&albumCount=20&songCount=50
// returns matching artists, albums and songs in one go. Playlists aren't
// part of search3, so they're filtered from getPlaylists (your own plus
// the ones others share).

export type SearchKind = 'artist' | 'song' | 'album' | 'playlist';

// One row in the results or in "Recent searches". Every kind is turned
// into this same shape, so the page can show them all in one list.
export type SearchItem = {
  kind: SearchKind;
  id: string;
  title: string; // "Indigo"
  subtitle: string; // the artist or owner: "Luna Okafor" ("" for artists)
  coverArt: ImageSourcePropType | null;
  song?: Song; // songs carry the whole song, so they can be played
  artistId?: string; // songs and albums: whose they are, for the artist link
};

// The results, in the order the "All" filter shows them.
export async function searchLibrary(query: string): Promise<SearchItem[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches = (text: string) => text.toLowerCase().includes(q);

  const artists: SearchItem[] = mockLibrary
    .filter(artist => matches(artist.name))
    .map(artist => ({
      kind: 'artist',
      id: artist.id,
      title: artist.name,
      subtitle: '',
      coverArt: artist.albums[0]?.coverArt ?? null,
    }));

  const songs: SearchItem[] = allMockSongs()
    .filter(song => matches(song.title) || matches(song.artist))
    .slice(0, 50)
    .map(song => ({
      kind: 'song',
      id: song.id,
      title: song.title,
      subtitle: song.artist,
      artistId: song.artistId,
      coverArt: song.coverArt,
      song,
    }));

  const albums: SearchItem[] = mockLibrary
    .flatMap(artist => artist.albums)
    .filter(album => matches(album.name) || matches(album.artist))
    .map(album => ({
      kind: 'album',
      id: album.id,
      title: album.name,
      subtitle: album.artist,
      artistId: album.artistId,
      coverArt: album.coverArt,
    }));

  const playlists: SearchItem[] = getMockPlaylists()
    .filter(playlist => matches(playlist.name))
    .map(playlist => ({
      kind: 'playlist',
      id: playlist.id,
      title: playlist.name,
      subtitle: playlist.owner,
      coverArt: playlist.coverArt,
    }));

  return [...artists, ...songs, ...albums, ...playlists];
}
