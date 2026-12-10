import { PlaceholderScreen } from './PlaceholderScreen';

// Tabs that aren't built yet show a placeholder.
// (The Home tab uses HomeStack from src/navigation instead.)
export const QueueScreen = () => <PlaceholderScreen title="Queue" />;
export const PlaylistsScreen = () => <PlaceholderScreen title="Playlists" />;
export const SettingsScreen = () => <PlaceholderScreen title="Settings" />;
