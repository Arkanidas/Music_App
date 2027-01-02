// The shapes of our music data. Fields are named like the Subsonic API
// (the API Navidrome speaks). src/api/mappers.ts turns the server's answers
// into these.

export type Song = {
  id: string;
  title: string;
  track: number; // position on the album, starting at 1
  disc?: number; // which CD it's on, if the album has several
  duration: number; // length in seconds, e.g. 214 = 3:34
  artist: string;
  artistId: string;
  album: string;
  albumId: string;
  // The server's id for the cover, e.g. "al-3f2…". <CoverImage> turns it
  // into a picture in the size it needs. null = no cover.
  coverArt: string | null;
  genre?: string; // e.g. 'Synthwave' (Subsonic sends it with each song)
  genres?: string[]; // all of them, when the file has more than one
  playCount?: number; // how often this user played it (Navidrome counts per user)
  suffix?: string; // the file type, e.g. 'flac' or 'mp3'
};

export type Album = {
  id: string;
  name: string;
  artist: string;
  artistId: string;
  genre: string;
  releaseDate: string; // ISO date, e.g. '2021-10-08' ('2021' if only the year is known)
  year: number;
  songCount: number;
  duration: number; // total length of all songs, in seconds
  coverArt: string | null;
  songs: Song[]; // empty in lists of albums; filled by getAlbum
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
  playCount: number; // how often it was played on this phone (used by "Most used")
  coverArt: string | null;
  pinned: boolean; // pinned playlists stay at the top, like Liked Songs in Spotify
  isPublic: boolean; // can the other users on the Pi see it?
  editable: boolean; // false for other users' playlists and smart playlists
};
