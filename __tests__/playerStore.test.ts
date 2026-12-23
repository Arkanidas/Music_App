import { songAfter, usePlayerStore } from '../src/store/playerStore';
import { Song } from '../src/types/music';

// The rules of your queue and the main queue (see playerStore.ts).

const song = (id: string) => ({ id, title: id } as Song);
const songs = (ids: string) => [...ids].map(song);
const store = () => usePlayerStore.getState();
const ids = (list: Song[]) => list.map(({ id }) => id).join('');
const after = () => songAfter(store())?.id;

beforeEach(() => {
  usePlayerStore.setState(usePlayerStore.getInitialState());
  songs('ABCD').forEach(store().addToQueue);
});

test('play starts at the top, next follows the queue, songs stay in it', () => {
  store().startQueue();
  expect(store().current?.id).toBe('A');
  store().skipNext();
  store().skipNext();
  expect(store().current?.id).toBe('C');
  expect(ids(store().queue)).toBe('ABCD');
  store().startQueue();
  expect(store().current?.id).toBe('A');
  expect(after()).toBe('B');
});

test('the queue stops at its end, or starts over with repeat', () => {
  store().startQueue('D');
  expect(after()).toBeUndefined();
  store().skipNext();
  expect(store()).toMatchObject({ isPlaying: false, current: { id: 'D' } });
  store().cycleRepeat();
  expect(after()).toBe('A');
  store().skipNext();
  expect(store().current?.id).toBe('A');
});

test('picking another song leaves the queue, which stays as it is', () => {
  store().startQueue('B');
  store().playList(songs('X'), 'song-X');
  store().addUpNext(songs('XYZ'), 'song-X');
  store().addUpNext(songs('Q'), 'song-other'); // came too late
  expect(ids(store().upNext)).toBe('YZ');
  store().skipNext();
  expect(store().current?.id).toBe('Y');
  store().stepBack();
  expect(store().current?.id).toBe('X');
  store().stepBack(); // not back into the queue
  expect(store().current?.id).toBe('X');
  expect(ids(store().queue)).toBe('ABCD');
  store().startQueue();
  expect(store().current?.id).toBe('A');
});

test('previous goes back one place in the queue', () => {
  store().startQueue('C');
  store().stepBack();
  expect(store().current?.id).toBe('B');
  store().removeFromQueue('B');
  store().stepBack();
  expect(store().current?.id).toBe('A');
  store().stepBack();
  expect(store().current?.id).toBe('A');
});

test('the right song follows after changing the queue', () => {
  store().startQueue('B');
  store().moveInQueue(3, 0); // DABC
  expect(after()).toBe('C');
  store().moveInQueue(2, 0); // BDAC
  expect(after()).toBe('D');
  store().removeFromQueue('B'); // the playing one
  expect(after()).toBe('D');
  store().removeFromQueue('D');
  expect(after()).toBe('A');
  store().clearQueue();
  expect(after()).toBeUndefined();
  store().addToQueue(song('E'));
  expect(after()).toBe('E');
});

test('removing the last song while it plays, then adding one', () => {
  store().startQueue('D');
  store().removeFromQueue('D');
  expect(after()).toBeUndefined();
  store().addToQueue(song('E'));
  expect(after()).toBe('E');
});

test('play next goes into the list that is playing', () => {
  store().startQueue('B');
  store().playNext(song('D'));
  expect(ids(store().queue)).toBe('ABDC');
  expect(after()).toBe('D');
  store().addToQueue(song('B')); // the playing one stays where it is
  expect(ids(store().queue)).toBe('ABDC');
  store().playList(songs('XY'), 'list');
  store().playNext(song('Z'));
  expect(after()).toBe('Z');
  expect(ids(store().queue)).toBe('ABDC');
});

test('shuffle only mixes the songs still to come', () => {
  store().startQueue('B');
  store().toggleShuffle();
  expect(ids(store().queue).slice(0, 2)).toBe('AB');
  expect([...ids(store().queue)].sort().join('')).toBe('ABCD');
});
