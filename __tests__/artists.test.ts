import { ArtistPage, POPULAR_COUNT, withPlay } from '../src/api/artists';
import { Song } from '../src/types/music';

// Only the sorting is tested here, so nothing has to be asked from the Pi.
jest.mock('../src/api/subsonic', () => ({}));
jest.mock('../src/api/library', () => ({}));

const song = (id: string, playCount: number) =>
  ({ id, title: id, playCount } as Song);

const page = {
  songs: [
    song('a', 0),
    song('b', 3),
    song('c', 9),
    song('d', 1),
    song('e', 4),
    song('f', 2),
    song('g', 5),
    song('h', 0),
  ],
  popular: [],
} as unknown as ArtistPage;

const ids = (songs: Song[]) => songs.map(({ id }) => id).join('');

test('Popular is your 6 most played songs, the most played first', () => {
  const { popular } = withPlay(page, 'c');
  expect(popular).toHaveLength(POPULAR_COUNT);
  expect(ids(popular)).toBe('cgebfd');
  expect(popular[0].playCount).toBe(10);
});

test('a song climbs when it gets more plays', () => {
  let after = page;
  for (let i = 0; i < 6; i++) after = withPlay(after, 'h');
  expect(ids(after.popular)).toBe('chgebf');
});

test('a play of a song by someone else changes nothing', () => {
  expect(withPlay(page, 'other')).toBe(page);
});
