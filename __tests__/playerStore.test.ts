import {
  setPlayRules,
  songAfter,
  usePlayerStore,
} from '../src/store/playerStore';
import { Song } from '../src/types/music';

// The rules of your queue and the main queue (see playerStore.ts).

const song = (id: string) => ({ id, title: id } as Song);
const songs = (ids: string) => [...ids].map(song);
const store = () => usePlayerStore.getState();
const ids = (list: Song[]) => list.map(({ id }) => id).join('');
const after = () => songAfter(store())?.id;

beforeEach(() => {
  setPlayRules({ canPlay: () => true });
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

test('the queue stops at its end', () => {
  store().startQueue('D');
  expect(after()).toBeUndefined();
  store().skipNext();
  expect(store()).toMatchObject({ isPlaying: false, current: { id: 'D' } });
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

const sorted = (list: Song[]) => [...ids(list)].sort().join('');
// Plays on until every one of `count` songs has had its turn.
const hear = (count: number) => {
  let heard = '';
  for (let i = 0; i < count; i++) {
    heard += store().current?.id;
    // The song that was loaded early is the one that really plays.
    const expected = after();
    store().skipNext();
    if (expected) expect(store().current?.id).toBe(expected);
  }
  return heard;
};

test('loop plays the same song again; next still goes to the next one', () => {
  store().startQueue('B');
  store().toggleLoopSong();
  store().setPosition(200);
  store().finishSong();
  store().finishSong();
  expect(store()).toMatchObject({
    isPlaying: true,
    position: 0,
    current: { id: 'B' },
  });
  store().skipNext();
  store().finishSong();
  expect(store().current?.id).toBe('C');
  store().toggleLoopSong();
  store().finishSong();
  expect(store().current?.id).toBe('D');
});

test('shuffle in the queue: every song once, and back in order after', () => {
  store().startQueue('C');
  store().toggleShuffle();
  expect(store().current?.id).toBe('C');
  expect(ids(store().queue)[0]).toBe('C');
  expect(sorted(store().queue)).toBe('ABCD');
  store().addToQueue(song('E'));
  store().removeFromQueue('A');
  store().toggleShuffle();
  expect(ids(store().queue)).toBe('BCDE');
  expect(after()).toBe('D');
  store().toggleShuffle();
  expect([...hear(4)].sort().join('')).toBe('BCDE');
  expect(store().isPlaying).toBe(false);
});

test('the queue starts with a random song when shuffle is on', () => {
  store().toggleShuffle();
  const firsts = new Set<string | undefined>();
  for (let i = 0; i < 100; i++) {
    store().startQueue();
    firsts.add(store().current?.id);
    expect(store().nextIndex).toBe(1);
  }
  expect(firsts.size).toBe(4);
  // Tapping a song in the mixed queue leaves the others where they are.
  const mixed = ids(store().queue);
  store().startQueue(mixed[2]);
  expect(ids(store().queue)).toBe(mixed);
  expect(after()).toBe(mixed[3]);
  store().toggleShuffle();
  expect(ids(store().queue)).toBe('ABCD');
});

test('shuffle in a playlist: all songs each round, then back in order', () => {
  store().playPlaylist(songs('VWXYZ'), 'list', 2);
  store().toggleShuffle();
  expect(store().current?.id).toBe('X');
  expect(sorted(store().upNext)).toBe('VWYZ'); // also the ones above it
  let last = '';
  for (let round = 0; round < 20; round++) {
    const heard = hear(5);
    expect([...heard].sort().join('')).toBe('VWXYZ');
    expect(heard[0]).not.toBe(last); // never twice in a row
    last = heard[4];
  }
  while (store().current?.id !== 'X') store().skipNext();
  store().playNext(song('Q'));
  store().toggleShuffle();
  expect(ids(store().history)).toBe('VW');
  expect(ids(store().upNext)).toBe('QYZ');
  store().skipNext(); // Q isn't in the playlist: go on after X
  store().toggleShuffle();
  expect(sorted(store().upNext)).toBe('VWXYZ');
});

test('shuffle after picking a song mixes what follows, and puts it back', () => {
  store().toggleShuffle();
  store().playList(songs('P'), 'song-P');
  store().addUpNext(songs('QRST'), 'song-P');
  expect(sorted(store().upNext)).toBe('QRST');
  store().toggleShuffle();
  expect(ids(store().upNext)).toBe('QRST');
  store().skipNext();
  store().toggleShuffle();
  expect(sorted(store().upNext)).toBe('RST'); // not P: that was heard
});

test('a playlist starts at the top and goes round', () => {
  store().playPlaylist(songs('XYZ'), 'list');
  expect(store().current?.id).toBe('X');
  store().skipNext();
  store().skipNext();
  expect(store().current?.id).toBe('Z');
  expect(after()).toBe('X');
  store().finishSong();
  expect(store()).toMatchObject({ isPlaying: true, current: { id: 'X' } });
  expect(ids(store().upNext)).toBe('YZ');
});

test('a song in the middle of a playlist: the songs above it come round too', () => {
  store().playList(songs('Q'), 'song-Q'); // must not end up in the round
  store().playPlaylist(songs('XYXZ'), 'list', 3); // X is in it twice
  expect(after()).toBe('X');
  store().skipNext();
  expect(store().current?.id).toBe('X');
  expect(ids(store().upNext)).toBe('YZ');
  store().playPlaylist(songs('XYZ'), 'list', 1);
  store().stepBack();
  expect(store().current?.id).toBe('X');
  store().stepBack(); // the top: stays there
  expect(store().current?.id).toBe('X');
  store().playPlaylist([], 'empty');
  expect(store().sourceId).toBe('list');
});

test('picking another song or your queue leaves the playlist', () => {
  store().playPlaylist(songs('XY'), 'list');
  store().playList(songs('Q'), 'song-Q');
  expect(after()).toBeUndefined();
  store().skipNext();
  expect(store()).toMatchObject({ isPlaying: false, current: { id: 'Q' } });
  store().playPlaylist(songs('XY'), 'list');
  store().startQueue('D');
  expect(after()).toBeUndefined();
  expect(ids(store().queue)).toBe('ABCD');
});

test('a shuffled playlist: a random song, then all the others', () => {
  store().toggleShuffle();
  const firsts = new Set<string | undefined>();
  for (let i = 0; i < 100; i++) {
    store().playPlaylist(songs('XYZ'), 'list');
    firsts.add(store().current?.id);
    expect(store().upNext).toHaveLength(2);
  }
  expect(firsts.size).toBe(3);
  store().playPlaylist(songs('XYZ'), 'list', 1); // a song you tapped
  expect(store().current?.id).toBe('Y');
  expect(sorted(store().upNext)).toBe('XZ');
});

test('a song removed from the playing playlist does not come round again', () => {
  store().playPlaylist(songs('XYZ'), 'list', 1);
  store().leaveOut('X', 'other'); // not the playlist that's playing
  expect(ids(store().history)).toBe('X');
  store().leaveOut('X', 'list');
  store().skipNext();
  expect(store().current?.id).toBe('Z');
  expect(after()).toBe('Y');
  // The playing one plays on, but doesn't come round either.
  store().leaveOut('Z', 'list');
  expect(store().current?.id).toBe('Z');
  store().skipNext();
  expect(store().current?.id).toBe('Y');
  expect(after()).toBe('Y');
  store().leaveOut('Y', 'list'); // the last one: the music stops after it
  expect(after()).toBeUndefined();
  store().skipNext();
  expect(store().isPlaying).toBe(false);
});

describe('without the Pi', () => {
  const refuse = jest.fn();
  const only = (downloaded: string) =>
    setPlayRules({ canPlay: ({ id }) => downloaded.includes(id), refuse });
  beforeEach(() => refuse.mockClear());

  test('a playlist plays only its downloaded songs, round and round', () => {
    only('WY');
    store().playPlaylist(songs('VWXYZ'), 'list');
    expect(store().current?.id).toBe('W');
    expect(after()).toBe('Y');
    store().skipNext();
    expect(store().current?.id).toBe('Y');
    store().stepBack();
    expect(store().current?.id).toBe('W');
    store().skipNext();
    expect(after()).toBe('W');
    store().skipNext();
    expect(store().current?.id).toBe('W');
    // The Pi is back: nothing was lost, and the order is still the same.
    setPlayRules({ canPlay: () => true });
    expect(ids(store().history) + 'W' + ids(store().upNext)).toBe('VWXYZ');
  });

  test('shuffle picks only downloaded songs', () => {
    only('WY');
    store().toggleShuffle();
    store().playPlaylist(songs('VWXYZ'), 'list');
    for (let i = 0; i < 10; i++) {
      expect([...hear(2)].sort().join('')).toBe('WY');
    }
  });

  test('your queue passes over songs that are not downloaded', () => {
    only('BD');
    store().startQueue();
    expect(store().current?.id).toBe('B');
    expect(after()).toBe('D');
    store().skipNext();
    store().stepBack();
    expect(store().current?.id).toBe('B');
    expect(ids(store().queue)).toBe('ABCD');
  });

  test('a song that is not downloaded is refused, the music goes on', () => {
    only('Y');
    store().playPlaylist(songs('XY'), 'list');
    store().playPlaylist(songs('XY'), 'list', 0);
    store().playList(songs('Q'), 'song-Q');
    store().startQueue('A');
    expect(refuse).toHaveBeenCalledTimes(3);
    expect(store()).toMatchObject({ isPlaying: true, current: { id: 'Y' } });
  });
});
