import { ImageSourcePropType } from 'react-native';
import { mockLibrary } from '../data/mockLibrary';
import { Album, Artist, Song } from '../types/music';

// Everything the artist page shows, in one object.
export type ArtistPage = {
  artist: Artist;
  image: ImageSourcePropType | null; // the big photo (null: a gradient instead)
  songs: Song[]; // every song by them on the Pi, newest release first
  popular: Song[]; // the 5 songs this user played most
  releases: Release[]; // newest first
  bio: string;
  genres: string[];
  related: RelatedArtist[]; // similar artists that are on the Pi too
};

// Albums with 1–3 songs count as singles and EPs, like on Spotify.
export type Release = Album & { kind: 'album' | 'single' };

export type RelatedArtist = {
  id: string;
  name: string;
  image: ImageSourcePropType | null;
};

// ⚠️ PLACEHOLDER: built from the mock library. With the real server:
//   getArtist?id=…        → the artist and their albums (getAlbum for songs)
//   getArtistInfo2?id=…   → biography, photos (Navidrome fetches them from
//                           Last.fm / Spotify) and similar artists, which
//                           by default only lists artists that are on the Pi
//   songs' playCount      → "142 plays by you" and the Popular order, since
//                           Navidrome counts plays per user.
export async function fetchArtistPage(
  artistId: string,
): Promise<ArtistPage | null> {
  const artist = mockLibrary.find(a => a.id === artistId);
  if (!artist) return null;

  const releases: Release[] = [...artist.albums]
    .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
    .map(album => ({
      ...album,
      kind: album.songCount <= 3 ? 'single' : 'album',
    }));
  const songs = releases.flatMap(album => album.songs);
  const popular = [...songs]
    .sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0))
    .slice(0, 5);
  const genres = [...new Set(artist.albums.map(album => album.genre))];

  return {
    artist,
    image: null,
    songs,
    popular,
    releases,
    bio: MOCK_BIOS[artist.name] ?? '',
    genres,
    related: mockLibrary
      .filter(other => other.id !== artist.id)
      .map(other => ({ id: other.id, name: other.name, image: null })),
  };
}

const MOCK_BIOS: Record<string, string> = {
  'Neon Harbor':
    'A synthwave duo from Gothenburg making music for empty highways and city lights after dark. Big analog synths, drum machines and a lot of reverb.',
  'The Velvet Pines':
    'A four-piece indie band from the woods outside Umeå. Jangly guitars, warm harmonies and songs about small towns and long winters.',
  'Luna Okafor':
    'Stockholm-based songwriter mixing late-night soul with soft synths and close-mic vocals. Her songs are built for headphones, rainy buses and the hour after midnight.',
  'Kiln & Copper':
    'Acoustic instruments meet glitchy electronics. A producer and a cellist from Malmö who record in an old pottery workshop.',
};
