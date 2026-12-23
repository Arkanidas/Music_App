import { CardGrid } from '../components/CardGrid';
import { albumToCard } from '../components/MediaCard';
import { usePlayAlbum } from '../hooks/usePlayAlbum';
import { useHomeStore } from '../store/homeStore';

// The "See all" page for Just released: the 30 newest albums in a 2-column
// grid. Tapping one plays it.
export function JustReleasedScreen() {
  const albums = useHomeStore(state => state.justReleased);
  const playAlbum = usePlayAlbum();
  return <CardGrid items={albums.map(albumToCard)} onPress={playAlbum} />;
}
