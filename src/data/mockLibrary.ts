import { ImageSourcePropType } from 'react-native';
import { Album, Artist, Playlist, Song } from '../types/music';
import { USER_NAME } from './mockUser';

// One cover image used for every album and song.
// require() tells Metro to bundle the file. The path is relative to this file.
const PLACEHOLDER_COVER: ImageSourcePropType = require('../images/tame.jpg');

// Each track is written as [title, duration in seconds].
type TrackData = [title: string, duration: number];

type AlbumData = {
  name: string;
  genre: string;
  releaseDate: string;
  tracks: TrackData[];
};

// A made-up but fixed play count (0–150) for each song, from its id.
function mockPlayCount(songId: string): number {
  // FNV-1a: a simple hash that gives very different numbers even for
  // ids that differ in one letter.
  let hash = 2166136261;
  for (const char of songId) {
    // eslint-disable-next-line no-bitwise -- a hash is bit-mixing by design
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  // Squared, so most songs have few plays and a handful have many.
  // eslint-disable-next-line no-bitwise -- turns the hash into a positive number
  const x = ((hash >>> 0) % 1000) / 1000;
  return Math.round(x * x * 150);
}

// Turns the short data below into full Artist → Album → Song objects.
// It fills in ids, track numbers, links back to the artist and album,
// and totals (song count, album length), so the data stays readable.
function makeArtist(index: number, name: string, albums: AlbumData[]): Artist {
  const artistId = `ar-${index}`;

  const builtAlbums: Album[] = albums.map((albumData, albumIndex) => {
    const albumId = `${artistId}-al-${albumIndex + 1}`;

    const songs: Song[] = albumData.tracks.map(([title, duration], i) => ({
      id: `${albumId}-so-${i + 1}`,
      title,
      track: i + 1,
      duration,
      artist: name,
      artistId,
      album: albumData.name,
      albumId,
      coverArt: PLACEHOLDER_COVER,
      genre: albumData.genre,
      playCount: mockPlayCount(`${albumId}-so-${i + 1}`),
    }));

    return {
      id: albumId,
      name: albumData.name,
      artist: name,
      artistId,
      genre: albumData.genre,
      releaseDate: albumData.releaseDate,
      year: Number(albumData.releaseDate.slice(0, 4)), // '2021-10-08' → 2021
      songCount: songs.length,
      duration: songs.reduce((sum, song) => sum + song.duration, 0),
      coverArt: PLACEHOLDER_COVER,
      songs,
    };
  });

  return {
    id: artistId,
    name,
    albumCount: builtAlbums.length,
    albums: builtAlbums,
  };
}

// Picks `count` songs by taking turns between the artists (1, 2, 3, 4, 1, 2…).
// Each round jumps `step` songs ahead so picks come from different albums.
// `start` lets two lists (Quick picks, Recently played) pick different songs.
function pickAcrossArtists(count: number, step: number, start: number): Song[] {
  // One flat list of songs per artist. flatMap turns albums → songs into one list.
  const songsPerArtist = mockLibrary.map(artist =>
    artist.albums.flatMap(album => album.songs),
  );

  const picks: Song[] = [];
  for (let round = 0; picks.length < count; round++) {
    for (const songs of songsPerArtist) {
      picks.push(songs[(round * step + start) % songs.length]);
    }
  }
  return picks.slice(0, count);
}

// Placeholder "recommendations" for the Quick picks section. The real version
// will pick songs based on what the user listens to.
export function getMockQuickPicks(count = 12): Song[] {
  return pickAcrossArtists(count, 9, 2);
}

// Placeholder listening history, newest first. 30 songs, so the Home section
// (max 15) and the "See all" page (everything) show different amounts.
export function getMockRecentlyPlayed(count = 30): Song[] {
  return pickAcrossArtists(count, 5, 0);
}

// Placeholder queue: the first song is "now playing", the rest are up next.
export function getMockQueue(count = 7): Song[] {
  return pickAcrossArtists(count, 4, 6);
}

// Placeholder "just released": the newest albums first. The library has
// 18 albums, so asking for 20 gives all 18. Later this will be the albums
// most recently added to the server.
export function getMockJustReleased(count = 20): Album[] {
  return (
    mockLibrary
      .flatMap(artist => artist.albums) // every album, from every artist
      // Newest first. ISO dates ('2025-05-02') sort correctly as plain text,
      // so localeCompare is enough. b before a means descending order.
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
      .slice(0, count)
  );
}

// The placeholder library: 4 artists, 4–5 albums each, 8–10 songs per album.
export const mockLibrary: Artist[] = [
  makeArtist(1, 'Neon Harbor', [
    // A single: one song on its own.
    {
      name: 'Afterglow',
      genre: 'Synthwave',
      releaseDate: '2026-11-14',
      tracks: [['Afterglow', 216]],
    },
    {
      name: 'Midnight Transit',
      genre: 'Synthwave',
      releaseDate: '2017-03-10',
      tracks: [
        ['Departure Lights', 212],
        ['Chrome Avenue', 245],
        ['Night Bus to Nowhere', 198],
        ['Signal Lost', 231],
        ['Velvet Tunnel', 264],
        ['Overpass', 187],
        ['Rearview Neon', 223],
        ['Last Stop', 251],
        ['Transit Dreams', 279],
      ],
    },
    {
      name: 'Glass Skylines',
      genre: 'Synthwave',
      releaseDate: '2019-06-21',
      tracks: [
        ['Skyline Fever', 204],
        ['Reflections', 233],
        ['Glass Hearts', 219],
        ['Rooftop Radio', 241],
        ['City of Mirrors', 257],
        ['Elevator Love', 192],
        ['High Rise', 226],
        ['Window Light', 238],
        ['Sunset Grid', 249],
        ['Skyline Reprise', 176],
      ],
    },
    {
      name: 'Afterglow Protocol',
      genre: 'Synthwave',
      releaseDate: '2021-10-08',
      tracks: [
        ['Boot Sequence', 168],
        ['Afterglow', 236],
        ['Memory Leak', 221],
        ['Soft Reset', 247],
        ['Lightspeed', 213],
        ['Analog Heart', 259],
        ['Protocol 9', 230],
        ['Shutdown', 284],
      ],
    },
    {
      name: 'Static Bloom',
      genre: 'Synthpop',
      releaseDate: '2024-02-16',
      tracks: [
        ['Static Bloom', 228],
        ['Wildflower Frequency', 214],
        ['Bloom Theory', 241],
        ['Interference', 197],
        ['Pastel Noise', 233],
        ['Radio Garden', 252],
        ['Feedback Loop', 219],
        ['Petals in the Wire', 246],
        ['Bloom Again', 271],
      ],
    },
  ]),

  makeArtist(2, 'The Velvet Pines', [
    // A single: one song on its own.
    {
      name: 'Pinewood',
      genre: 'Indie Rock',
      releaseDate: '2026-09-05',
      tracks: [['Pinewood', 201]],
    },
    {
      name: 'Woodsmoke & Wires',
      genre: 'Indie Rock',
      releaseDate: '2015-09-04',
      tracks: [
        ['Woodsmoke', 241],
        ['Telephone Poles', 218],
        ['Backroad Hymn', 263],
        ['Copper Mornings', 205],
        ['Barn Fire', 232],
        ['Distant Thunder', 249],
        ['Fence Line', 197],
        ['Wires Hum Low', 288],
      ],
    },
    {
      name: 'Northbound Letters',
      genre: 'Indie Rock',
      releaseDate: '2017-11-17',
      tracks: [
        ['Dear North', 226],
        ['Snow on the Mailbox', 239],
        ['Postmark', 201],
        ['Frozen Lake Waltz', 257],
        ['Ink and Frost', 214],
        ['Northern Lights Out', 246],
        ['Return Address', 222],
        ['Cabin Fever', 198],
        ['Last Letter', 274],
      ],
    },
    {
      name: 'Paper Lanterns',
      genre: 'Indie Folk',
      releaseDate: '2020-04-24',
      tracks: [
        ['Paper Lanterns', 233],
        ['Festival Night', 207],
        ['Kite String', 219],
        ['Lantern Parade', 245],
        ['Candle Wax', 191],
        ['Floating', 263],
        ['River of Lights', 238],
        ['Ash and Paper', 216],
        ['Slow Burn', 252],
        ['Morning After', 229],
      ],
    },
    {
      name: 'Hollow Season',
      genre: 'Indie Folk',
      releaseDate: '2022-08-12',
      tracks: [
        ['Hollow', 248],
        ['Autumn Debt', 221],
        ['Bare Branches', 236],
        ['Harvest Moon Blues', 259],
        ['Fallow Ground', 204],
        ['Leaves Like Letters', 227],
        ['The Long Cold', 266],
        ['Spring Will Come', 243],
      ],
    },
    {
      name: 'Quiet Engines',
      genre: 'Indie Rock',
      releaseDate: '2025-01-31',
      tracks: [
        ['Quiet Engines', 237],
        ['Idle Hands', 212],
        ['Diesel Lullaby', 254],
        ['Rust Belt Romance', 229],
        ['Garage Light', 201],
        ['Gearshift', 218],
        ['Open Road Psalm', 271],
        ['Spare Parts', 196],
        ['Engine Off', 283],
      ],
    },
  ]),

  makeArtist(3, 'Luna Okafor', [
    // A single: one song on its own.
    {
      name: 'Indigo',
      genre: 'Neo Soul',
      releaseDate: '2025-10-17',
      tracks: [['Indigo', 229]],
    },
    {
      name: 'Satin Hours',
      genre: 'R&B',
      releaseDate: '2018-02-09',
      tracks: [
        ['Satin Hours', 224],
        ['Slow Dance Alone', 241],
        ['Late Checkout', 209],
        ['Lipstick on the Glass', 233],
        ['Midnight Call', 218],
        ['Silk Road Love', 256],
        ['Candlelight', 247],
        ['Pillow Talk', 202],
        ['Sunrise Goodbye', 268],
      ],
    },
    {
      name: 'Honey Static',
      genre: 'R&B',
      releaseDate: '2020-07-17',
      tracks: [
        ['Honey Static', 216],
        ['Sweet Distortion', 229],
        ['Radio Love', 238],
        ['Sticky Summer', 205],
        ['Golden Frequency', 244],
        ['Buzz', 187],
        ['Hive Mind', 221],
        ['Nectar', 253],
        ['Drip', 199],
        ['Honey Moon', 276],
      ],
    },
    {
      name: 'Blue Room Sessions',
      genre: 'Neo Soul',
      releaseDate: '2022-11-04',
      tracks: [
        ['Blue Room', 262],
        ['Indigo', 238],
        ['Rainy Tuesday', 247],
        ['Cobalt Kiss', 215],
        ['Sapphire', 229],
        ['Ocean in My Chest', 281],
        ['Navy Nights', 233],
        ['Blue Hour', 255],
      ],
    },
    {
      name: 'Golden Hour Theory',
      genre: 'R&B',
      releaseDate: '2024-09-27',
      tracks: [
        ['Golden Hour', 226],
        ['Theory of Us', 241],
        ['Sunlit', 213],
        ['Amber Eyes', 237],
        ['Warm Static', 219],
        ['Gilded', 248],
        ['Dusk Patrol', 205],
        ['Halo Light', 259],
        ['Golden Hour (Reprise)', 174],
      ],
    },
  ]),

  makeArtist(4, 'Kiln & Copper', [
    // A single: one song on its own.
    {
      name: 'Ember',
      genre: 'Folktronica',
      releaseDate: '2026-02-20',
      tracks: [['Ember', 244]],
    },
    {
      name: 'First Light Foundry',
      genre: 'Folktronica',
      releaseDate: '2016-05-13',
      tracks: [
        ['First Light', 253],
        ['Foundry', 231],
        ['Molten', 246],
        ['Anvil Song', 212],
        ['Hammer & Hum', 228],
        ['Forge Fire', 264],
        ['Cooling Down', 219],
        ['Iron Dawn', 277],
      ],
    },
    {
      name: 'Ember Maps',
      genre: 'Folktronica',
      releaseDate: '2018-10-19',
      tracks: [
        ['Ember Maps', 238],
        ['Charcoal Coast', 221],
        ['Spark Trail', 204],
        ['Smoke Signals', 246],
        ['Kindling', 197],
        ['Campfire Atlas', 259],
        ['Glow Roads', 226],
        ['Cinder Valley', 233],
        ['Firefly Index', 211],
        ['Embers Out', 268],
      ],
    },
    {
      name: 'Salt and Circuit',
      genre: 'Electronic',
      releaseDate: '2021-03-26',
      tracks: [
        ['Salt and Circuit', 242],
        ['Sea Static', 219],
        ['Copper Tide', 236],
        ['Brine Machine', 208],
        ['Coastal Code', 251],
        ['Lighthouse Loop', 227],
        ['Wave Function', 244],
        ['Rust & Salt', 213],
        ['Harbor Signal', 279],
      ],
    },
    {
      name: 'Lowland Choir',
      genre: 'Folk',
      releaseDate: '2023-06-09',
      tracks: [
        ['Lowland Choir', 261],
        ['Marsh Hymn', 234],
        ['Reed Song', 219],
        ['Floodplain', 247],
        ['Heron', 206],
        ['Mudlark', 223],
        ['Delta Psalm', 256],
        ['Evening Bells', 289],
      ],
    },
    {
      name: 'Tidewater',
      genre: 'Folktronica',
      releaseDate: '2025-05-02',
      tracks: [
        ['Tidewater', 241],
        ['Low Tide', 218],
        ['Driftwood', 232],
        ['Undertow', 255],
        ['Saltmarsh', 207],
        ['Moon Pull', 226],
        ['Estuary', 249],
        ['Sandbar', 198],
        ['Shoreline', 237],
        ['High Tide Home', 272],
      ],
    },
  ]),
];

// Placeholder playlists for the Library tab:
// [name, number of songs, date it was last changed, how often it was played].
// The date and play count are only there so the sort menu has something
// to sort by. Later these come from Navidrome's getPlaylists call.
type PlaylistData = [
  name: string,
  songCount: number,
  changed: string,
  playCount: number,
];

const PLAYLISTS: PlaylistData[] = [
  ['Late Night Drive', 48, '2026-12-08', 214],
  ['Focus Flow', 112, '2026-11-30', 388],
  ['Rainy Days', 37, '2026-10-14', 52],
  ['Gym Hype', 64, '2026-12-05', 167],
  ['Synthwave Essentials', 85, '2026-09-21', 301],
  ['Sunday Morning', 29, '2026-11-16', 45],
  ['Indie Discoveries', 73, '2026-12-01', 98],
  ['R&B Slow Jams', 51, '2026-08-02', 133],
  ['Road Trip', 96, '2026-07-19', 76],
  ['Coding Beats', 140, '2026-12-09', 412],
  ['Throwbacks', 58, '2026-05-11', 189],
  ['Summer 2025', 42, '2025-08-30', 64],
  ['Chill Vibes', 67, '2026-11-02', 255],
  ['Golden Hour', 33, '2026-06-24', 21],
];

export function getMockPlaylists(): Playlist[] {
  // "Liked Songs" is special: it's always pinned at the top.
  const liked: Playlist = {
    id: 'pl-liked',
    name: 'Liked Songs',
    owner: USER_NAME,
    songCount: cappedCount(1203),
    changed: '2026-12-10',
    playCount: 980,
    coverArt: PLACEHOLDER_COVER,
    pinned: true,
  };
  const others = PLAYLISTS.map(([name, songCount, changed, playCount], i) => ({
    id: `pl-${i + 1}`,
    name,
    owner: USER_NAME,
    songCount: cappedCount(songCount),
    changed,
    playCount,
    coverArt: PLACEHOLDER_COVER,
    pinned: false,
  }));
  return [liked, ...others];
}

// Every song in the library, in one list.
export function allMockSongs(): Song[] {
  return mockLibrary.flatMap(artist =>
    artist.albums.flatMap(album => album.songs),
  );
}

// Placeholder playlists can't hold more songs than the library has.
function cappedCount(count: number) {
  return Math.min(count, allMockSongs().length);
}

// The songs in one placeholder playlist. Each playlist id gives its own
// fixed selection: the id decides where to start and how far to jump, so
// "Gym Hype" always has the same songs, but different ones from "Focus Flow".
// Later the real list comes from Navidrome (getPlaylist), not from here.
export function getMockPlaylistSongs(playlistId: string): Song[] {
  const playlist = getMockPlaylists().find(p => p.id === playlistId);
  if (!playlist) {
    return [];
  }
  const all = allMockSongs();
  // Turn the id into a number: 'pl-7' → a stable seed.
  const seed = [...playlistId].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  // A jump that shares no factor with the list length visits every song
  // once before repeating, so there are never duplicates.
  const steps = [7, 11, 13, 17, 19, 23];
  const candidate = steps[seed % steps.length];
  const step = all.length % candidate === 0 ? 1 : candidate;
  const songs: Song[] = [];
  for (let i = 0; i < playlist.songCount; i++) {
    songs.push(all[(seed + i * step) % all.length]);
  }
  return songs;
}
