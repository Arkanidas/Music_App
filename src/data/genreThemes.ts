// The colours of the player page's background, per music genre.
// The page lights up in the colours of whatever is playing; later each
// genre can also get its own animations.

export type GenreTheme = {
  beams: [string, string]; // the two light beams from the top
  glow: string; // the glow around the cover and the play button
};

// The first entry whose word appears in the song's genre wins, so more
// specific words come first ('synthpop' before 'pop').
const THEMES: [word: string, theme: GenreTheme][] = [
  ['synthwave', { beams: ['#F472B6', '#A855F7'], glow: '#9333EA' }],
  ['synthpop', { beams: ['#E879F9', '#818CF8'], glow: '#C026D3' }],
  ['house', { beams: ['#22D3EE', '#A855F7'], glow: '#0891B2' }],
  ['techno', { beams: ['#22D3EE', '#6366F1'], glow: '#4F46E5' }],
  ['electronic', { beams: ['#22D3EE', '#A855F7'], glow: '#7C3AED' }],
  ['hip hop', { beams: ['#FACC15', '#F97316'], glow: '#EA580C' }],
  ['hip-hop', { beams: ['#FACC15', '#F97316'], glow: '#EA580C' }],
  ['rap', { beams: ['#FACC15', '#F97316'], glow: '#EA580C' }],
  ['metal', { beams: ['#EF4444', '#F97316'], glow: '#B91C1C' }],
  ['rock', { beams: ['#FB923C', '#F43F5E'], glow: '#E11D48' }],
  ['folk', { beams: ['#FCD34D', '#A3E635'], glow: '#D97706' }],
  ['jazz', { beams: ['#FBBF24', '#F472B6'], glow: '#B45309' }],
  ['classical', { beams: ['#FDE68A', '#C4B5FD'], glow: '#A78BFA' }],
  ['r&b', { beams: ['#F472B6', '#FB7185'], glow: '#DB2777' }],
  ['pop', { beams: ['#F472B6', '#60A5FA'], glow: '#C026D3' }],
];

// Purple, for songs without a genre or with one not listed above.
export const DEFAULT_THEME: GenreTheme = {
  beams: ['#F472B6', '#A855F7'],
  glow: '#7C3AED',
};

export function themeForGenre(genre: string | undefined): GenreTheme {
  const name = genre?.toLowerCase() ?? '';
  return THEMES.find(([word]) => name.includes(word))?.[1] ?? DEFAULT_THEME;
}
