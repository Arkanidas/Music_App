// Central place for the app's colours, so every screen uses the same palette.
// Dark purple-black base, with violet/magenta highlights and "glass" surfaces.
export const colors = {
  background: '#0B0714', // near-black with a hint of purple, behind everything
  backgroundTop: '#1E1036', // dark purple at the top of each screen, fading into `background`
  surface: '#150E24', // solid dark purple, for pages that cover the aurora
  border: 'rgba(255, 255, 255, 0.10)', // thin light edge around glass shapes

  white: '#FFFFFF', // sung lyrics, text on photos
  textPrimary: '#F5F0FF', // slightly purple-tinted white
  textSecondary: '#A99BC9', // soft lavender, for artists, labels, inactive icons

  accent: '#A855F7', // main purple highlight
  accentLight: '#C4B5FD', // light lavender, for links like "See all"
  accentDeep: '#6D28D9', // deep violet, for the dark end of gradients
  accentPink: '#D946EF', // magenta, for the bright end of gradients

  // "Glass": a see-through white or purple layer on top of the background.
  glass: 'rgba(255, 255, 255, 0.06)',
  glassPurple: 'rgba(124, 58, 237, 0.32)', // amethyst tint for the tab bar
  glassBorder: 'rgba(255, 255, 255, 0.14)',

  online: '#4ADE80', // green dot: the Pi is reachable
  offline: '#F87171', // red dot: the Pi can't be reached

  removeDim: '#7F1D1D', // dark red behind a row that's being swiped away
  remove: '#DC2626', // bright red: letting go now removes it

  // Aurora blob colours, drifting behind the content.
  aurora: ['#7C3AED', '#C026D3', '#4F46E5', '#9333EA'],

  searchBackground: 'rgba(255, 255, 255, 0.08)', // glass search box
  searchText: '#F5F0FF',
  searchPlaceholder: '#8E82AC',
} as const;
