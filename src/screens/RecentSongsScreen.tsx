import { CardGrid } from '../components/CardGrid';
import { songToCard } from '../components/MediaCard';
import { useHomeStore } from '../store/homeStore';
import { playSong } from '../player/mainQueue';

// The "See all" page for Recently played: every song in a 2-column grid.
// Tapping one plays it, then more from its album and artist.
export function RecentSongsScreen() {
  const songs = useHomeStore(state => state.recentlyPlayed);
  return (
    <CardGrid
      items={songs.map(songToCard)}
      onPress={(_, index) => playSong(songs[index])}
    />
  );
}
