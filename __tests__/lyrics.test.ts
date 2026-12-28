import {
  cleanTitle,
  firstArtist,
  LrclibResult,
  pickLyrics,
} from '../src/api/lyrics';
import {
  makeRows,
  parseLrc,
  parseWordFile,
  scrollSteps,
} from '../src/utils/lyrics';

// Reading lyrics and timing the karaoke rows. (The words are made up.)
jest.mock('../src/downloads/files', () => ({ lyricsFile: jest.fn() }));
jest.mock('../src/api/subsonic', () => ({ request: jest.fn() }));

const FILE = `version: '1.0'
metadata:
  title: Test
lines:
- text: red it's "blue"
  start_ms: 1000
  end_ms: 3000
  words:
  - text: 'red '
    start_ms: 1000
  - text: 'it''s '
    start_ms: 1500
  - text: "\\"blue\\""
    start_ms: 2500
- text: green
  start_ms: 5000
  end_ms: 6000
  words:
  - text: green
    start_ms: 5000
plain: |
  red
`;

test('a time per line: empty lines and long pauses end a line', () => {
  const lines = parseLrc(
    '[ar:Someone]\n[00:10.50] one two\n[00:12.50] six ten\n[00:13.50]\n[01:14.50] far off\n[00:14.50] one two',
  );
  expect(lines.map(({ text, start }) => [text, start])).toEqual([
    ['one two', 10.5],
    ['six ten', 12.5],
    ['one two', 14.5],
    ['far off', 74.5],
  ]);
  expect(lines[0].end).toBe(12.5);
  expect(lines[1].end).toBe(13.5);
  expect(lines[2].end).toBeLessThan(20); // not a whole minute
  expect(Number.isFinite(lines[3].end)).toBe(true);
});

test('a time per word', () => {
  expect(parseWordFile(FILE)).toEqual([
    {
      text: 'red it\'s "blue"',
      start: 1,
      end: 3,
      words: [
        { at: 0, start: 1 },
        { at: 4, start: 1.5 },
        { at: 9, start: 2.5 },
      ],
    },
    { text: 'green', start: 5, end: 6, words: [{ at: 0, start: 5 }] },
  ]);
  // The same file with the lists further to the right.
  const indented = FILE.replace(/^( *- | {2,})/gm, '  $1');
  expect(parseWordFile(indented)).toEqual(parseWordFile(FILE));
});

test('a line that is too long becomes two rows, one after the other', () => {
  const rows = makeRows(parseWordFile(FILE), [
    { text: "red it's ", width: 80 },
    { text: '"blue"\n', width: 60 },
    { text: 'green', width: 50 },
  ]);
  expect(rows.map(({ text }) => text)).toEqual(["red it's", '"blue"', 'green']);
  expect(rows[0]).toMatchObject({ start: 1, width: 80 });
  expect(rows[0].xs[0]).toBe(0);
  expect(rows[0].xs[rows[0].xs.length - 1]).toBe(80);
  expect(rows[0].times).toContain(1.5); // "it's"
  expect(rows[1]).toMatchObject({ start: 2.5, end: 3 });
  for (const { times, xs } of rows) {
    expect(times).toHaveLength(xs.length);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  }
});

test('the rows move up just before a new one is sung', () => {
  const text = Array.from({ length: 7 }, (_, i) => `[00:1${i}.00] row${i}`);
  const lines = parseLrc(text.join('\n'));
  const rows = makeRows(
    lines,
    lines.map(line => ({ text: line.text, width: 40 })),
  );
  const steps = scrollSteps(rows);
  expect(steps.map(({ to }) => to)).toEqual([12, 13, 14]); // then the end shows
  // Very fast lines: still one step after the other.
  const fast = scrollSteps(rows.map(row => ({ ...row, start: 5 })));
  fast.slice(1).forEach((s, i) => expect(s.from).toBeGreaterThan(fast[i].to));
});

test('picks the same version of the song, with times per word if it can', () => {
  const result = (more: Partial<LrclibResult>): LrclibResult => ({
    trackName: 'Test',
    duration: 100,
    instrumental: false,
    plainLyrics: 'red',
    syncedLyrics: '[00:01.00] red',
    ...more,
  });
  const words = { hasWordSync: true, lyricsfile: FILE };
  const pick = (...results: LrclibResult[]) => pickLyrics(results, 'Test', 101);
  expect(pick(result({}), result(words))?.lines).toHaveLength(2);
  expect(pick(result({}), result({ ...words, duration: 200 }))?.lines).toEqual([
    expect.objectContaining({ text: 'red' }),
  ]);
  expect(pick(result({ duration: 200 }))).toEqual({ lines: [], plain: 'red' });
  expect(pick(result({ trackName: 'Other' }))).toBeNull();
  expect(
    pick(result({ instrumental: true, syncedLyrics: null, plainLyrics: null })),
  ).toEqual({ lines: [], instrumental: true });
});

test('searches with a simple title and artist', () => {
  expect(cleanTitle('Wake Me Up (feat. Justice)')).toBe('Wake Me Up');
  expect(cleanTitle("Please Don't Go - Radio Edit")).toBe("Please Don't Go");
  expect(cleanTitle('Without Me')).toBe('Without Me');
  expect(firstArtist('The Weeknd/Justice')).toBe('The Weeknd');
  expect(firstArtist('50 Cent, DJ Whoo Kid')).toBe('50 Cent');
});
