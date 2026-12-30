import { findBeat, FRAME } from '../src/utils/beat';

// Finding the kicks of a song (see utils/beat.ts).

// The bass of a drum: `kicks` in seconds. Each is strong at once and then
// dies away, over a little noise.
function drum(kicks: number[], seconds: number): number[] {
  return Array.from({ length: seconds / FRAME }, (_, i) => {
    const since = kicks
      .map(kick => i * FRAME - kick)
      .filter(s => s >= 0 && s < 0.3);
    const noise = 0.0002 * (1 + Math.sin(i * 12.9898));
    return noise + (since.length ? 0.2 * Math.exp(-since[0] * 14) : 0);
  });
}
const every = (gap: number, from: number, to: number) =>
  Array.from(
    { length: Math.floor((to - from) / gap) },
    (_, i) => from + i * gap,
  );
const nearest = (times: number[], to: number) =>
  Math.min(...times.map(time => Math.abs(time - to)));

test('finds the speed and every kick', () => {
  for (const bpm of [150, 172, 200]) {
    const kicks = every(60 / bpm, 0.73, 60);
    const beat = findBeat(drum(kicks, 60))!;
    expect(Math.abs(beat.bpm - bpm)).toBeLessThanOrEqual(1);
    for (const kick of kicks.slice(2, -2)) {
      expect(nearest(beat.times, kick)).toBeLessThan(0.025);
    }
  }
});

test('keeps counting without a drum, but without kicks', () => {
  const gap = 0.4;
  const kicks = [...every(gap, 0.5, 24.4), ...every(gap, 36.5, 60)];
  const { times, kicks: force } = findBeat(drum(kicks, 60))!;
  const during = (from: number, to: number) =>
    force.filter((_, i) => times[i] > from && times[i] < to);
  expect(during(26, 35).length).toBeGreaterThan(18);
  expect(Math.max(...during(26, 35))).toBeLessThan(0.3);
  expect(Math.min(...during(38, 58))).toBeGreaterThan(0.6);
  // And on the kicks again after the break.
  for (const kick of kicks.filter(k => k > 39 && k < 58)) {
    expect(nearest(times, kick)).toBeLessThan(0.025);
  }
});

test('silence has no beat', () => {
  expect(findBeat(new Array(6000).fill(0))).toBeNull();
  expect(findBeat([])).toBeNull();
});
