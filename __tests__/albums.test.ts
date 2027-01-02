import { completeAlbum, fetchArtistPage } from '../src/api/artists';
import { Album } from '../src/types/music';
import { fillGaps, isCredited, joinPieces } from '../src/utils/albumPieces';

// A small pretend Pi, with albums cut into pieces like the real one does.
type Piece = { name: string; artist: string; year: number; tracks: number[] };
const mockPieces: Piece[] = [
  { name: 'The Massacre', artist: '50 Cent', year: 2005, tracks: [1, 2, 4, 5] },
  { name: 'The Massacre', artist: '50 Cent/Olivia', year: 2005, tracks: [3] },
  { name: 'The Massacre', artist: 'Tony Yayo', year: 2005, tracks: [6] },
  { name: 'The Massacre', artist: 'A Metal Band', year: 2005, tracks: [1, 2] },
  { name: 'The Massacre', artist: '50 Cent', year: 2005, tracks: [2] }, // a copy
  {
    name: 'The Kanan Tape',
    artist: 'Lloyd Banks/50 Cent/G-Unit',
    year: 2016,
    tracks: [1, 2, 3, 4],
  },
  { name: 'Encore', artist: 'Eminem', year: 2004, tracks: [1, 2, 3, 4, 5] },
  { name: 'Encore', artist: 'Eminem/50 Cent', year: 2004, tracks: [6] },
  { name: '50 Cent', artist: '50 Cent', year: 1999, tracks: [1, 2, 3] },
  { name: 'In da Club', artist: '50 Cent', year: 2003, tracks: [1] },
];

const mockAlbum = (piece: Piece, i: number) => ({
  ...piece,
  id: `p${i}`,
  songCount: piece.tracks.length,
});

jest.mock('../src/api/subsonic', () => ({
  request: async () => ({
    artist: {
      id: 'fifty',
      name: '50 Cent',
      album: mockPieces.map(mockAlbum).filter(a => a.artist === '50 Cent'),
    },
  }),
}));
jest.mock('../src/api/library', () => ({
  searchAlbums: async (query: string) =>
    mockPieces
      .map(mockAlbum)
      .filter(a => `${a.name} ${a.artist}`.includes(query)),
  fetchAlbums: async (ids: string[]) => {
    const { toAlbum } = jest.requireActual('../src/api/mappers');
    return ids.map(id => {
      const piece = mockAlbum(mockPieces[Number(id.slice(1))], 0);
      const song = piece.tracks.map(track => ({
        id: `${id}-${track}`,
        title: `Song ${track}`,
        track,
        artist: piece.artist,
      }));
      return toAlbum({ ...piece, id, song });
    });
  },
}));

const load = async () => (await fetchArtistPage('fifty'))!.releases;
const tracks = (release: { songs: { track: number }[] }) =>
  release.songs.map(({ track }) => track);

test('shows every album once, also the ones with guests on every song', async () => {
  const albums = (await load()).filter(({ kind }) => kind === 'album');
  expect(albums.map(({ name }) => name)).toEqual([
    'The Kanan Tape',
    'The Massacre',
    '50 Cent', // only 3 songs, but named after the artist
  ]);
});

test('puts the songs with guests back in their place, without copies', async () => {
  const massacre = (await load()).find(r => r.name === 'The Massacre')!;
  expect(tracks(massacre)).toEqual([1, 2, 3, 4, 5]);
  expect(massacre.songCount).toBe(5);
});

test("leaves out someone else's album they're a guest on", async () => {
  expect((await load()).map(({ name }) => name)).not.toContain('Encore');
});

test('a few songs still make a single', async () => {
  const single = (await load()).find(r => r.name === 'In da Club')!;
  expect(single.kind).toBe('single');
});

test('adds songs by only others, but not another album with that name', async () => {
  const massacre = (await load()).find(r => r.name === 'The Massacre')!;
  const whole = await completeAlbum(massacre);
  expect(tracks(whole)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(whole.id).toBe(massacre.id);
});

test('recognises an artist between other names', () => {
  expect(isCredited('50 Cent, DJ Whoo Kid', '50 Cent')).toBe(true);
  expect(isCredited('Made famous by Lady Gaga', 'Lady Gaga')).toBe(true);
  expect(isCredited('AC/DC', 'AC/DC')).toBe(true);
  expect(isCredited('Beyoncé/JAŸ-Z', 'JAŸ-Z')).toBe(true);
  expect(isCredited('Travis Scott feat. Drake', 'Drake')).toBe(true);
  expect(isCredited('Queen Latifah', 'Queen')).toBe(false);
  expect(isCredited('The Jacksons', 'Jackson')).toBe(false);
});

// Most files on the Pi have no track number at all.
const unnumbered = (...titles: string[]) =>
  ({
    name: 'Angels',
    songCount: titles.length,
    songs: titles.map(title => ({ title, track: 0, duration: 200 })),
  } as Album);
const titlesOf = ({ songs }: Album) => songs.map(({ title }) => title).join('');

test('without track numbers, the songs are in order of title', () => {
  const album = joinPieces([unnumbered('D', 'B'), unnumbered('C', 'A')]);
  expect(titlesOf(album)).toBe('ABCD');
});

test('without track numbers, missing songs are still added', () => {
  const album = unnumbered('A', 'B', 'D');
  expect(titlesOf(fillGaps(album, [unnumbered('C')]))).toBe('ABCD');
  // Too big to be a piece, or a song that's already there: another album.
  expect(fillGaps(album, [unnumbered('E', 'F', 'G')])).toBe(album);
  expect(fillGaps(album, [unnumbered('A')])).toBe(album);
});
