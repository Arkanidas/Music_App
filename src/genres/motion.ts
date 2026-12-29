// Small sums that the genre backgrounds share.

// Spreads numbers evenly between 0 and 1 without a visible pattern. Not
// random, so the page looks equally good every time.
export const spread = (i: number, step: number) => (i * step) % 1;

export const between = ([from, to]: number[], at: number) =>
  from + (to - from) * at;

// A smooth wave between -1 and 1. One turn is once up and down.
export const wave = (turns: number) => Math.sin(turns * 2 * Math.PI);

// Points along a path from 0 to 1, enough of them for smooth curves.
const STEPS = 96;
export const PATH = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
