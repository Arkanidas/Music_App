// Turns the measurements of a song (see player/waves.ts) into the bars of the
// progress bar.

export type Wave = {
  loudness: number[]; // of every piece of the song, in decibels (0 = the most)
  tone: number[]; // how high it sounds, in Hz
};

export const PIECE_SECONDS = 0.25;

const LOWEST_BAR = 0.08;
const SILENCE = -70; // decibels

// What counts most for a bar's height: how strong the music is, then how high.
const LOUDNESS_PART = 0.6;
// The difference between a song's lowest and highest bars is at least this
// much. Without it, a song that's equally strong all the way would get wild
// bars from differences nobody can hear.
const MIN_LOUDNESS_RANGE = 8; // decibels
const MIN_TONE_RANGE = 1; // octaves

// Heights (0–1) for `count` bars. Every song follows the same rules, and is
// compared with itself: its strongest, highest parts get the tallest bars.
export function waveBars(
  { loudness, tone }: Wave,
  duration: number,
  count: number,
): number[] {
  if (count === 0) return [];
  // Each bar covers the same time as its place in the progress bar.
  const pieces = duration > 0 ? duration / PIECE_SECONDS : loudness.length;
  const bars = Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i / count) * pieces);
    const to = Math.max(from + 1, Math.floor(((i + 1) / count) * pieces));
    let strength = 0;
    let octaves = 0;
    for (let p = from; p < Math.min(to, loudness.length); p++) {
      const power = 10 ** (loudness[p] / 10);
      strength += power;
      // Ears hear tones in octaves: 200 → 400 Hz is as big a step as
      // 2000 → 4000. Quiet moments count less for the tone.
      octaves += Math.log2(Math.max(20, tone[p])) * power;
    }
    const db = 10 * Math.log10(strength / (to - from));
    return db > SILENCE ? { db, octaves: octaves / strength } : null;
  });
  const sound = bars.filter(bar => bar !== null);
  const loud = scale(
    sound.map(bar => bar.db),
    MIN_LOUDNESS_RANGE,
  );
  const high = scale(
    sound.map(bar => bar.octaves),
    MIN_TONE_RANGE,
  );
  return bars.map(bar => {
    if (!bar) return LOWEST_BAR; // silence
    const height =
      LOUDNESS_PART * loud(bar.db) + (1 - LOUDNESS_PART) * high(bar.octaves);
    return LOWEST_BAR + (1 - LOWEST_BAR) * height;
  });
}

// Returns a function that turns a value into 0 (low for this song) to 1
// (high). The few most extreme values are left out, so one odd moment, like a
// fade-out, doesn't squash all the other bars together.
function scale(values: number[], minRange: number) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (part: number) =>
    sorted[Math.round(part * (sorted.length - 1))] ?? 0;
  const top = at(0.97);
  const bottom = Math.min(at(0.05), top - minRange);
  return (value: number) =>
    Math.min(1, Math.max(0, (value - bottom) / (top - bottom)));
}
