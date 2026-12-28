import { Album, Artist, Song } from '../types/music';
import { shuffled } from '../utils/shuffle';
import { fetchAlbums } from './library';
import { SubsonicAlbum, toAlbum } from './mappers';
import { NOT_FOUND, request, SubsonicError } from './subsonic';

// Everything the artist page shows, in one object.
export type ArtistPage = {
  artist: Artist;
  songs: Song[]; // every song by them on the Pi, newest release first
  popular: Song[]; // the songs this user played most (see mostPlayed)
  releases: Release[]; // newest first
  genres: string[];
};

// The part that comes from the internet (Navidrome asks Last.fm and others),
// which can take a few seconds the first time. The page shows without it.
export type ArtistInfo = {
  image: string | null; // the address of a photo (null: a gradient instead)
  bio: string;
  related: RelatedArtist[]; // similar artists that are on the Pi too
};

// Albums with 1–3 songs count as singles and EPs, like on Spotify.
export type Release = Album & { kind: 'album' | 'single' };

export type RelatedArtist = {
  id: string;
  name: string;
  coverArt: string; // the Pi's id for their photo
};

// "Various Artists" can have hundreds of albums; the newest 100 are enough.
const MAX_ALBUMS = 100;

const MIX_ALBUMS = 10;
const MIX_SONGS = 50;

// Popular shows this many songs at most.
export const POPULAR_COUNT = 6;

// Your own most played songs, the most played one first. Navidrome counts
// plays per account, so this is your top list, not everyone's. Songs with
// equally many plays stay in the order they came in: newest release first.
const mostPlayed = (songs: Song[]) =>
  [...songs]
    .sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0))
    .slice(0, POPULAR_COUNT);

// The same page after one more play of a song: its count goes up by one, and
// Popular is sorted again.
export function withPlay(page: ArtistPage, songId: string): ArtistPage {
  if (!page.songs.some(song => song.id === songId)) return page;
  const songs = page.songs.map(song =>
    song.id === songId
      ? { ...song, playCount: (song.playCount ?? 0) + 1 }
      : song,
  );
  return { ...page, songs, popular: mostPlayed(songs) };
}

// The artist and all their music. null if no artist has that id.
export async function fetchArtistPage(
  artistId: string,
): Promise<ArtistPage | null> {
  try {
    const { artist } = await request<{
      artist: { id: string; name: string; album?: SubsonicAlbum[] };
    }>('getArtist', { id: artistId });

    const newestFirst = (artist.album ?? [])
      .map(toAlbum)
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
      .slice(0, MAX_ALBUMS);
    const albums = await fetchAlbums(newestFirst.map(album => album.id));
    const releases = albums.map<Release>(album => ({
      ...album,
      kind: album.songCount <= 3 ? 'single' : 'album',
    }));
    const songs = releases.flatMap(album => album.songs);

    return {
      artist: {
        id: artist.id,
        name: artist.name,
        albumCount: albums.length,
        albums,
      },
      songs,
      popular: mostPlayed(songs),
      releases,
      genres: [...new Set(albums.map(album => album.genre).filter(Boolean))],
    };
  } catch (error) {
    if (error instanceof SubsonicError && error.code === NOT_FOUND) return null;
    throw error;
  }
}

// A mix of songs by an artist, to keep playing after a song or album of
// theirs: from a few random albums, except the one that was just played.
export async function fetchArtistMix(
  artistId: string,
  exceptAlbumId: string,
): Promise<Song[]> {
  const { artist } = await request<{ artist: { album?: SubsonicAlbum[] } }>(
    'getArtist',
    { id: artistId },
  );
  const ids = (artist.album ?? [])
    .map(album => album.id)
    .filter(id => id !== exceptAlbumId);
  const albums = await fetchAlbums(shuffled(ids).slice(0, MIX_ALBUMS));
  // Compilations have songs by others too: leave those out.
  const songs = albums
    .flatMap(album => album.songs)
    .filter(song => song.artistId === artistId);
  return shuffled(songs).slice(0, MIX_SONGS);
}

// A few facts about an artist, for the player's Artist tab. Quicker than
// fetchArtistPage, because it doesn't need the songs themselves.
export type ArtistFacts = {
  songs: number; // on the Pi
  releases: number;
  plays: number; // how often you played them
  genres: string[]; // the ones they have most, at most 3
};

export async function fetchArtistFacts(artistId: string): Promise<ArtistFacts> {
  const { artist } = await request<{ artist: { album?: SubsonicAlbum[] } }>(
    'getArtist',
    { id: artistId },
  );
  const albums = artist.album ?? [];
  const total = (count: (album: SubsonicAlbum) => number | undefined) =>
    albums.reduce((sum, album) => sum + (count(album) ?? 0), 0);
  const genres = new Map<string, number>();
  for (const { genre } of albums) {
    if (genre) genres.set(genre, (genres.get(genre) ?? 0) + 1);
  }
  return {
    songs: total(album => album.songCount),
    releases: albums.length,
    plays: total(album => album.playCount),
    genres: [...genres]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([genre]) => genre),
  };
}

// Biography, photo and similar artists.
export async function fetchArtistInfo(artistId: string): Promise<ArtistInfo> {
  const { artistInfo2: info } = await request<{
    artistInfo2?: {
      biography?: string;
      largeImageUrl?: string;
      similarArtist?: { id?: string; name: string; coverArt?: string }[];
    };
  }>('getArtistInfo2', { id: artistId, count: 12 }, { timeout: 30_000 });
  return {
    image: info?.largeImageUrl || null,
    bio: plainText(info?.biography ?? ''),
    // Similar artists that aren't on the Pi have no id.
    related: (info?.similarArtist ?? []).flatMap(({ id, name, coverArt }) =>
      // Navidrome's photo of an artist is "ar-" and the artist's id.
      id ? [{ id, name, coverArt: coverArt || `ar-${id}` }] : [],
    ),
  };
}

// Biographies come with a "Read more on Last.fm" link and HTML codes.
function plainText(html: string): string {
  return html
    .replace(/<a\b[^>]*>.*?<\/a>\.?/gis, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
}
