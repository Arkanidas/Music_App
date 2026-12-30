import { toSong } from '../src/api/mappers';
import { genreOf } from '../src/genres';

// Needs the phone.
jest.mock('../src/hooks/useBeat', () => ({}));

const nameFor = (genre?: string, genres?: string[]) =>
  genreOf({ genre, genres })?.name;

test('every genre with "pop" in its name is pop', () => {
  for (const name of ['Pop', 'electropop', 'Pop Rock', 'Dance-Pop', 'K-Pop']) {
    expect(nameFor(name)).toBe('pop');
  }
});

test('rock and metal share a look, but pop rock is pop', () => {
  for (const name of ['Rock', 'Alternative Rock', 'Metal', 'Nu-Metal']) {
    expect(nameFor(name)).toBe('rock');
  }
  expect(nameFor('Pop Rock')).toBe('pop');
});

test('hip hop, rap and their kin share a look', () => {
  for (const name of [
    'Hip Hop',
    'Hip-Hop',
    'Rap',
    'Gangsta Rap',
    'Trap',
    'UK Drill',
    'Pop Rap',
  ]) {
    expect(nameFor(name)).toBe('hip hop');
  }
  expect(nameFor('Rap Rock')).toBe('rock');
  expect(genreOf({ artist: 'Eminem' })?.name).toBe('hip hop');
});

test('everything electronic shares a look', () => {
  for (const name of [
    'Electronic',
    'EDM',
    'Trap EDM',
    'Techno',
    'Deep House',
    'Progressive Trance',
    'Dubstep',
    'Vaporwave',
    'Drum & Bass',
    'Trip-Hop',
  ]) {
    expect(nameFor(name)).toBe('electronic');
  }
  expect(nameFor('Electropop')).toBe('pop');
  expect(nameFor('Garage Rock')).toBe('rock');
  expect(nameFor('Dancehall')).toBeUndefined();
});

test('hard and fast genres share a look', () => {
  for (const name of [
    'Hardstyle',
    'Hard Techno',
    'Deathcore',
    'Happy Hardcore',
    'Frenchcore',
    'Uptempo',
  ]) {
    expect(nameFor(name)).toBe('hard');
  }
  expect(nameFor('Techno')).toBe('electronic');
  expect(nameFor('Hardcore Rap')).toBe('hip hop');
  // Also when it's called electronic first.
  expect(nameFor('Electronic', ['Electronic', 'Hardstyle'])).toBe('hard');
});

test('other genres have no look yet', () => {
  expect(nameFor('Jazz')).toBeUndefined();
  expect(nameFor(undefined)).toBeUndefined();
});

test('pop also counts when it is not the first genre of the song', () => {
  const song = toSong({
    id: '1',
    title: 'Song',
    genre: 'Jazz',
    genres: [{ name: 'Jazz' }, { name: 'Dance Pop' }],
  });
  expect(genreOf(song)?.name).toBe('pop');
});

test('a real genre wins over the try-out list', () => {
  const artist = 'System Of A Down';
  expect(genreOf({ artist })?.name).toBe('rock');
  expect(genreOf({ artist: 'Michael Jackson/Slash' })?.name).toBe('pop');
  expect(genreOf({ artist, genre: 'Jazz' })).toBeNull();
});
