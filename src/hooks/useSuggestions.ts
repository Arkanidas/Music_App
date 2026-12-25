import { useState } from 'react';
import { useHomeStore } from '../store/homeStore';
import { useRecommendationsStore } from '../store/recommendationsStore';
import { Song } from '../types/music';

// The songs to choose from: the same ones as Quick picks on Home, without
// those the user chose "Don't recommend this" for. They're taken once, when
// the page opens, so a refresh on Home can't swap them while you're choosing.
// Only if there were none yet does it wait for Home to load them.
export function useSuggestions(): Song[] {
  const latest = useHomeStore(state => state.quickPicks);
  const [atOpen] = useState(latest);
  const hidden = useRecommendationsStore(state => state.hiddenSongIds);
  return (atOpen.length > 0 ? atOpen : latest).filter(
    song => !hidden.includes(song.id),
  );
}
