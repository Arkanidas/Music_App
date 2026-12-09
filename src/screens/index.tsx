import { PlaceholderScreen } from './PlaceholderScreen';

// One component per tab. Screens that are built get their own file;
// the rest still show a placeholder.
export { HomeScreen } from './HomeScreen';
export const QueueScreen = () => <PlaceholderScreen title="Queue" />;
export const PlaylistsScreen = () => <PlaceholderScreen title="Playlists" />;
export const SettingsScreen = () => <PlaceholderScreen title="Settings" />;
