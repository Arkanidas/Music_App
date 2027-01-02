import { Album, Playlist, Song } from '../types/music';

// Turns the server's answers into the app's own types. Fields the server may
// leave out (songs without an artist, albums without a year) get a sensible
// value here, so the screens never have to check.

type SubsonicDate = { year?: number; month?: number; day?: number };

export type SubsonicSong = {
  id: string;
  title: string;
  track?: number;
  discNumber?: number;
  duration?: number;
  artist?: string;
  artistId?: string;
  album?: string;
  albumId?: string;
  coverArt?: string;
  genre?: string;
  genres?: { name: string }[];
  playCount?: number;
  suffix?: string;
  played?: string; // when this user last played it
  starred?: string; // when this user marked it with ♥
};

export type SubsonicAlbum = {
  id: string;
  name: string;
  artist?: string;
  artistId?: string;
  genre?: string;
  year?: number;
  releaseDate?: SubsonicDate;
  originalReleaseDate?: SubsonicDate;
  songCount?: number;
  duration?: number;
  coverArt?: string;
  playCount?: number;
  song?: SubsonicSong[];
};

export type SubsonicPlaylist = {
  id: string;
  name: string;
  comment?: string;
  owner?: string;
  public?: boolean;
  readonly?: boolean; // smart playlists, which the server fills itself
  songCount?: number;
  duration?: number;
  changed?: string;
  coverArt?: string;
  entry?: SubsonicSong[];
};

export function toSong(song: SubsonicSong): Song {
  return {
    id: song.id,
    title: song.title,
    track: song.track ?? 0,
    disc: song.discNumber,
    duration: song.duration ?? 0,
    artist: song.artist || 'Unknown artist',
    artistId: song.artistId ?? '',
    album: song.album ?? '',
    albumId: song.albumId ?? '',
    coverArt: song.coverArt || null,
    genre: song.genre || undefined,
    genres: song.genres?.map(({ name }) => name),
    playCount: song.playCount ?? 0,
    suffix: song.suffix?.toLowerCase(),
  };
}

export function toAlbum(album: SubsonicAlbum): Album {
  return {
    id: album.id,
    name: album.name,
    artist: album.artist || 'Unknown artist',
    artistId: album.artistId ?? '',
    genre: album.genre ?? '',
    releaseDate:
      toIsoDate(album.releaseDate) ??
      toIsoDate(album.originalReleaseDate) ??
      String(album.year ?? ''),
    year: album.year ?? album.releaseDate?.year ?? 0,
    songCount: album.songCount ?? album.song?.length ?? 0,
    duration: album.duration ?? 0,
    coverArt: album.coverArt || null,
    songs: (album.song ?? []).map(toSong),
  };
}

export function toPlaylist(
  playlist: SubsonicPlaylist,
  username: string,
): Playlist {
  const owner = playlist.owner ?? username;
  return {
    id: playlist.id,
    name: playlist.name,
    owner,
    songCount: playlist.songCount ?? 0,
    changed: playlist.changed ?? '',
    playCount: 0, // counted on the phone, see playlistStore.ts
    coverArt: playlist.coverArt || null,
    pinned: false,
    isPublic: !!playlist.public,
    editable:
      owner.toLowerCase() === username.toLowerCase() && !playlist.readonly,
  };
}

// { year: 2021, month: 10, day: 8 } → "2021-10-08"
function toIsoDate(date: SubsonicDate | undefined): string | null {
  if (!date?.year) return null;
  const two = (n: number | undefined) => String(n || 1).padStart(2, '0');
  return `${date.year}-${two(date.month)}-${two(date.day)}`;
}
