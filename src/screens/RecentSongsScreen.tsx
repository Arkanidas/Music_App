import { CardGrid } from '../components/CardGrid';
import { songToCard } from '../components/MediaCard';
import { getMockRecentlyPlayed } from '../data/mockLibrary';

// Placeholder history, turned into cards. Later: the user's real history.
const recentCards = getMockRecentlyPlayed().map(songToCard);

// The "See all" page for Recently played: every song in a 2-column grid.
export function RecentSongsScreen() {
  return <CardGrid items={recentCards} />;
}
