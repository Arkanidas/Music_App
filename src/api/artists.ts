import { Album, Artist, Song } from '../types/music';
import {
  fillGaps,
  groupByName,
  isCredited,
  joinPieces,
} from '../utils/albumPieces';
import { mapLimit } from '../utils/async';
import { shuffled } from '../utils/shuffle';
import { fetchAlbums, searchAlbums } from './library';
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

export type Release = Album & {
  kind: 'album' | 'single';
  pieceIds: string[]; // the Pi's albums it was made of (see albumPieces.ts)
};

// Up to this many songs it's a single or EP, like on Spotify.
const SINGLE_SONGS = 3;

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

// An album of an artist, still in the pieces the Pi cut it into.
type AlbumInPieces = {
  pieces: SubsonicAlbum[];
  total: number; // songs on the whole album, as far as we know
};

const songsIn = (albums: SubsonicAlbum[]) =>
  albums.reduce((sum, album) => sum + (album.songCount ?? 0), 0);

// Every album of an artist. The Pi itself only lists the songs they made
// alone, so this also searches for the pieces with guests on them.
async function findAlbums(artistId: string) {
  const { artist } = await request<{
    artist: { id: string; name: string; album?: SubsonicAlbum[] };
  }>('getArtist', { id: artistId });
  const own = artist.album ?? [];
  const ownIds = new Set(own.map(({ id }) => id));
  const withGuests = (await searchAlbums(artist.name)).filter(
    album =>
      !ownIds.has(album.id) && isCredited(album.artist ?? '', artist.name),
  );

  const groups = await mapLimit(
    groupByName([...own, ...withGuests]),
    6,
    async (pieces): Promise<AlbumInPieces | null> => {
      const mine = songsIn(pieces);
      const isTheirs = pieces.some(({ id }) => ownIds.has(id));
      if (isTheirs && mine > SINGLE_SONGS) return { pieces, total: mine };
      // Not sure yet: look how big the whole album is. With only a few of its
      // songs they're a guest on someone else's album, and it's left out.
      const { name, year } = pieces[0];
      const total = Math.max(mine, songsIn(await findPieces(name, year)));
      return isTheirs || mine * 2 >= total ? { pieces, total } : null;
    },
  );
  return { artist, albums: groups.filter(group => group !== null) };
}

// Every piece of one album, whoever the Pi thinks it's by.
const findPieces = async (name: string, year: number | undefined) =>
  (await searchAlbums(name)).filter(
    album =>
      album.name.toLowerCase() === name.toLowerCase() &&
      (album.year || 0) === (year || 0),
  );

// The album with also the songs on it that are only by others. If there are
// none, it stays the same.
export async function completeAlbum(release: Release): Promise<Release> {
  const pieces = await findPieces(release.name, release.year);
  const others = pieces
    .map(({ id }) => id)
    .filter(id => !release.pieceIds.includes(id));
  return { ...release, ...fillGaps(release, await fetchAlbums(others)) };
}

// The artist and all their music. null if no artist has that id.
export async function fetchArtistPage(
  artistId: string,
): Promise<ArtistPage | null> {
  try {
    const { artist, albums: found } = await findAlbums(artistId);
    const newestFirst = found
      .map(({ pieces, total }) => ({
        ids: pieces.map(({ id }) => id),
        total,
        date: toAlbum(pieces[0]).releaseDate,
      }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, MAX_ALBUMS);
    const loaded = new Map(
      (await fetchAlbums(newestFirst.flatMap(({ ids }) => ids))).map(
        album => [album.id, album] as const,
      ),
    );
    const releases = newestFirst.map<Release>(({ ids, total }) => {
      const album = joinPieces(ids.map(id => loaded.get(id)!));
      // A few songs make a single, except when it's named after the artist:
      // that's an album with songs missing ("System Of A Down").
      const isSingle =
        total <= SINGLE_SONGS &&
        album.name.toLowerCase() !== artist.name.toLowerCase();
      return { ...album, kind: isSingle ? 'single' : 'album', pieceIds: ids };
    });
    const songs = releases.flatMap(album => album.songs);

    return {
      artist: {
        id: artist.id,
        name: artist.name,
        albumCount: releases.length,
        albums: releases,
      },
      songs,
      popular: mostPlayed(songs),
      releases,
      genres: [...new Set(releases.map(album => album.genre).filter(Boolean))],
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
  const { albums: found } = await findAlbums(artistId);
  const albums = found.flatMap(({ pieces }) => pieces);
  const genres = new Map<string, number>();
  for (const { pieces } of found) {
    const { genre } = pieces[0];
    if (genre) genres.set(genre, (genres.get(genre) ?? 0) + 1);
  }
  return {
    songs: songsIn(albums),
    releases: found.length,
    plays: albums.reduce((sum, album) => sum + (album.playCount ?? 0), 0),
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
