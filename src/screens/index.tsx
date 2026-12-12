import { PlaceholderScreen } from './PlaceholderScreen';

// Tabs that aren't built yet show a placeholder.
// (The Home tab uses HomeStack from src/navigation instead.)
export { PlaylistsScreen } from './PlaylistsScreen';
export { QueueScreen } from './QueueScreen';
export const SettingsScreen = () => <PlaceholderScreen title="Settings" />;
