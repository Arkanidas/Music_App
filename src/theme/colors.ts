// Central place for the app's colours, so every screen uses the same palette.
// Values are close to Spotify's dark theme.
export const colors = {
  background: '#121212', // main screen background
  tabBar: '#181818', // slightly lighter than the background so the bar stands out
  border: '#282828', // thin divider line above the tab bar
  textPrimary: '#FFFFFF',
  textSecondary: '#B3B3B3', // inactive icons and labels
  accent: '#1DB954', // green highlight for the active tab
  searchBackground: '#FFFFFF', // white search box, like Spotify
  searchText: '#121212', // dark text and icon inside the search box
  searchPlaceholder: '#6A6A6A', // grey "Search songs" hint
} as const;
