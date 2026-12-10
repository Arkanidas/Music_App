import { CardGrid } from '../components/CardGrid';
import { albumToCard } from '../components/MediaCard';
import { getMockJustReleased } from '../data/mockLibrary';

// The page shows at most 30 of the newest albums.
const MAX_ITEMS = 30;

// Placeholder albums, turned into cards. Later: the newest albums on the server.
const justReleasedCards = getMockJustReleased(MAX_ITEMS).map(albumToCard);

// The "See all" page for Just released: up to 30 albums in a 2-column grid.
export function JustReleasedScreen() {
  return <CardGrid items={justReleasedCards} />;
}
