import { PIECE_SECONDS, waveBars } from '../src/utils/wave';

// The bars of the progress bar (see utils/wave.ts).

// A song of parts: [seconds, decibels, Hz].
function song(...parts: [number, number, number][]) {
  const fill = (which: 1 | 2) =>
    parts.flatMap(part =>
      Array.from({ length: part[0] / PIECE_SECONDS }, () => part[which]),
    );
  const duration = parts.reduce((sum, part) => sum + part[0], 0);
  return { wave: { loudness: fill(1), tone: fill(2) }, duration };
}

test('stronger parts get taller bars, at the right place', () => {
  const { wave, duration } = song([60, -30, 500], [60, -10, 500]);
  const bars = waveBars(wave, duration, 4);
  expect(bars[0]).toBe(bars[1]);
  expect(bars[2]).toBe(bars[3]);
  expect(bars[2]).toBeGreaterThan(bars[1] + 0.4);
});

test('higher tones get taller bars when the strength is the same', () => {
  const { wave, duration } = song([60, -12, 300], [60, -12, 2400]);
  const [low, high] = waveBars(wave, duration, 2);
  expect(high).toBeGreaterThan(low + 0.3);
});

test('a song that is the same all the way has flat bars', () => {
  const { wave, duration } = song([60, -12, 500], [60, -12.5, 510]);
  const bars = waveBars(wave, duration, 10);
  expect(Math.max(...bars) - Math.min(...bars)).toBeLessThan(0.1);
});

test('turning the volume of a whole song down changes nothing', () => {
  const loud = song([30, -20, 300], [60, -8, 900], [30, -14, 600]);
  const quiet = song([30, -30, 300], [60, -18, 900], [30, -24, 600]);
  const a = waveBars(loud.wave, loud.duration, 12);
  const b = waveBars(quiet.wave, quiet.duration, 12);
  a.forEach((bar, i) => expect(bar).toBeCloseTo(b[i]));
});

test('silence, and a file that ends early, give the lowest bar', () => {
  const { wave } = song([50, -10, 500], [50, -100, 0]);
  const bars = waveBars(wave, 120, 12); // 20 seconds are missing
  expect(bars.slice(6).every(bar => bar === bars[11])).toBe(true);
  expect(bars[11]).toBeGreaterThan(0);
  expect(bars.every(bar => bar >= 0 && bar <= 1)).toBe(true);
});
