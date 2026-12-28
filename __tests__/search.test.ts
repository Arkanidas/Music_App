import { searchLibrary } from '../src/api/search';

// Which artists the search shows. The names are real ones from the Pi.

let mockArtists: { id: string; name: string; coverArt?: string }[] = [];
jest.mock('../src/api/subsonic', () => ({
  request: async (
    _method: string,
    { artistCount }: { artistCount: number },
  ) => ({
    searchResult3: {
      artist: mockArtists.slice(0, artistCount),
      song: [{ id: 's', title: 'Duet', artist: 'Elton John/Rina Sawayama' }],
    },
  }),
}));
jest.mock('../src/store/playlistStore', () => ({
  usePlaylistStore: { getState: () => ({ list: [] }) },
}));

const artist = (name: string, coverArt?: string) => ({
  id: name,
  name,
  coverArt,
});
const search = async () => {
  const results = await searchLibrary('sa');
  return results.filter(r => r.kind === 'artist').map(r => r.title);
};

test('several artists together are left out', async () => {
  mockArtists = [
    artist('Sash!/Rodriguez'),
    artist('Sade', 'photo'),
    artist('Rina Sawayama/Elton John'),
    artist('XXXTENTACION/Bass Santana/Kin$oul/Reddz'),
    artist('50 Cent, DJ Whoo Kid'),
    artist('Somebody feat. Somebody Else'),
  ];
  expect(await search()).toEqual(['Sade']);
});

test('real artists stay, with or without a photo', async () => {
  mockArtists = [
    artist('Earth, Wind & Fire', 'photo'),
    artist('Katrina & The Waves', 'photo'),
    artist('System Of A Down'),
    artist('The Jackson 5'),
    artist('Daft Punk'), // "ft" inside a word
    artist('AC/DC'),
    artist('Tyler, The Creator'),
  ];
  expect(await search()).toEqual(mockArtists.map(({ name }) => name));
});

test('many duets do not push a real artist out of the results', async () => {
  mockArtists = [
    ...Array.from({ length: 80 }, (_, i) => artist(`Beyoncé/Guest ${i}`)),
    artist('Beyoncé', 'photo'),
  ];
  expect(await search()).toEqual(['Beyoncé']);
});

test('songs by several artists are still found', async () => {
  const songs = (await searchLibrary('sa')).filter(r => r.kind === 'song');
  expect(songs[0].subtitle).toBe('Elton John/Rina Sawayama');
});
