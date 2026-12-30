import { useState } from 'react';
import { Genre } from '../genres';
import { usePlayerStore } from '../store/playerStore';
import { Fade } from './Fade';

// The moving background that belongs to the genre of the song (see
// src/genres). When the next song has another genre, the old background
// fades out while the new one fades in; between two songs of the same genre
// it just goes on.
export function GenreBackground({ genre }: { genre: Genre | null }) {
  const isPlaying = usePlayerStore(state => state.isPlaying);
  const songId = usePlayerStore(state => state.current?.id ?? null);
  // Normally one; two while one makes way for the other.
  const [shown, setShown] = useState<Genre[]>([]);
  if (genre && !shown.includes(genre)) setShown([...shown, genre]);

  return shown.map(item => (
    <Fade
      key={item.name}
      visible={item === genre}
      appear
      onGone={() => setShown(all => all.filter(other => other !== item))}
    >
      <item.Background
        isPlaying={isPlaying}
        songId={item === genre ? songId : null}
      />
    </Fade>
  ));
}
