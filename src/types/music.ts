import { ImageSourcePropType } from 'react-native';

// The shapes of our music data. Fields are named like the Subsonic API
// (the API Navidrome speaks), so the real data can replace the placeholder
// data later with few changes in the screens.

export type Song = {
  id: string;
  title: string;
  track: number; // position on the album, starting at 1
  duration: number; // length in seconds, e.g. 214 = 3:34
  artist: string;
  artistId: string;
  album: string;
  albumId: string;
  // Something an <Image> can show: require('./file.jpg') for a local file,
  // or { uri: 'https://...' } for a URL. null = no image yet.
  coverArt: ImageSourcePropType | null;
  genre?: string; // e.g. 'Synthwave' (Subsonic sends it with each song)
  playCount?: number; // how often this user played it (Navidrome counts per user)
};

export type Album = {
  id: string;
  name: string;
  artist: string;
  artistId: string;
  genre: string;
  releaseDate: string; // ISO date, e.g. '2021-10-08'
  year: number;
  songCount: number;
  duration: number; // total length of all songs, in seconds
  coverArt: ImageSourcePropType | null;
  songs: Song[];
};

export type Artist = {
  id: string;
  name: string;
  albumCount: number;
  albums: Album[];
};

export type Playlist = {
  id: string;
  name: string;
  owner: string; // who made it, shown as "Playlist • Leon"
  songCount: number;
  changed: string; // ISO date of the last change, e.g. '2026-12-08' (used by "Recent")
  playCount: number; // how often it was played (used by "Most used")
  coverArt: ImageSourcePropType | null;
  pinned: boolean; // pinned playlists stay at the top, like Liked Songs in Spotify
};
