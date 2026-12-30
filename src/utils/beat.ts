// Finds the beat of a song: when every kick of the drum comes.

export type Beat = {
  bpm: number;
  times: number[]; // of every beat, in seconds
  kicks: number[]; // how hard the drum hits on each of them; 0 = not at all
};

export const FRAME = 0.01; // seconds per measurement

// The speeds it looks for. Without limits, half or double the speed fits just
// as well. Songs around USUAL are the most likely.
const SLOWEST = 110;
const FASTEST = 260;
const USUAL = 160;
const SPREAD = 0.45; // in doublings; smaller = closer to USUAL
const SOFTEST = 0.25; // anything softer than this is no kick, 0–1
const STEADY = 300; // how much a beat wants to keep its distance to the last

// `bass`: how strong the low tones are, for every FRAME of the song. Returns
// null when there's no beat in it.
export function findBeat(bass: number[]): Beat | null {
  const hits = findHits(bass);
  const gap = findGap(hits);
  if (!gap) return null;
  const frames = followBeat(hits, gap);
  if (frames.length < 8) return null;

  // How hard each kick is, compared to the hard ones in the same song.
  const force = frames.map(at =>
    Math.max(...hits.slice(Math.max(0, at - 3), at + 4)),
  );
  const hard = [...force].sort((a, b) => a - b)[Math.floor(force.length * 0.7)];
  if (!(hard > 0)) return null;
  const span = frames[frames.length - 1] - frames[0];
  return {
    bpm: Math.round((60 * (frames.length - 1)) / (span * FRAME)),
    times: frames.map(at => Math.round(at * FRAME * 100) / 100),
    kicks: force.map(f => {
      const kick = (f / hard - SOFTEST) / (1 - SOFTEST);
      return Math.round(Math.min(1, Math.max(0, kick)) * 100) / 100;
    }),
  };
}

// Where the bass suddenly gets stronger. That's where a kick begins.
function findHits(bass: number[]): number[] {
  const loudest = bass.reduce((most, b) => Math.max(most, b), 1e-9);
  const level = bass.map(b => Math.log10(1 + 100 * Math.sqrt(b / loudest)));
  const rise = level.map((l, i) =>
    Math.max(0, l - Math.min(level[i - 1] ?? l, level[i - 2] ?? l)),
  );
  const soft = rise.map(
    (r, i) => 0.5 * r + 0.25 * ((rise[i - 1] ?? 0) + (rise[i + 1] ?? 0)),
  );
  const power = soft.reduce((sum, s) => sum + s * s, 0) / soft.length;
  const size = Math.sqrt(power) || 1;
  return soft.map(s => s / size);
}

// The number of frames between two beats: the distance at which the hits
// repeat themselves best.
function findGap(hits: number[]): number | null {
  const mean = hits.reduce((sum, h) => sum + h, 0) / hits.length;
  const h = hits.map(x => x - mean);
  const known = new Map<number, number>();
  const match = (gap: number) => {
    const before = known.get(gap);
    if (before !== undefined) return before;
    let sum = 0;
    for (let i = gap; i < h.length; i++) sum += h[i] * h[i - gap];
    known.set(gap, sum / h.length);
    return sum / h.length;
  };
  const from = Math.floor(60 / FASTEST / FRAME);
  const to = Math.ceil(60 / SLOWEST / FRAME);
  let best = 0;
  let bestScore = 0;
  for (let gap = from; gap <= to; gap++) {
    // Four beats further it should fit too. That also tells the exact gap,
    // to a quarter of a frame.
    for (let part = 0; part < 4; part++) {
      const exact = gap + part / 4;
      const octaves = Math.log2(60 / (exact * FRAME) / USUAL);
      const score =
        (match(Math.round(exact)) + match(Math.round(exact * 4))) *
        Math.exp(-0.5 * (octaves / SPREAD) ** 2);
      if (score > bestScore) {
        bestScore = score;
        best = exact;
      }
    }
  }
  return best || null;
}

// Goes through the song from beat to beat: each on a hit if possible, but
// always about one gap after the last. So it also counts on through a quiet
// part, and is right again when the drum comes back.
function followBeat(hits: number[], gap: number): number[] {
  const near = Math.round(gap * 0.75);
  const far = Math.round(gap * 1.3);
  const costs = Array.from(
    { length: far - near + 1 },
    (_, i) => STEADY * Math.log((near + i) / gap) ** 2,
  );
  const score = new Float64Array(hits.length);
  const before = new Int32Array(hits.length).fill(-1);
  for (let at = 0; at < hits.length; at++) {
    let best = 0;
    for (let i = 0; i < costs.length && at - near - i >= 0; i++) {
      const total = score[at - near - i] - costs[i];
      if (total > best) {
        best = total;
        before[at] = at - near - i;
      }
    }
    score[at] = hits[at] + best;
  }
  let at = Math.max(0, hits.length - far);
  for (let i = at; i < hits.length; i++) if (score[i] > score[at]) at = i;
  const frames: number[] = [];
  for (; at >= 0; at = before[at]) frames.push(at);
  return frames.reverse();
}
