import { useEffect } from 'react';
import { usePlayerStore } from '../store/playerStore';

// ⚠️ PLACEHOLDER for real playback: moves the song's position forward one
// second at a time while "playing", and at the end repeats it or goes to the next song.
// This lets the progress line and the song changes work before any audio
// does. Once react-native-track-player plays the songs, the position comes
// from the player instead (its useProgress hook) and this file goes away.
// Used once, in App.tsx.
export function usePlaybackClock() {
  const isPlaying = usePlayerStore(state => state.isPlaying);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      const { current, position, setPosition, finishSong } =
        usePlayerStore.getState();
      if (!current) return;
      if (position + 1 >= current.duration) {
        finishSong(); // repeats the song, or plays the next one
      } else {
        setPosition(position + 1);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying]);
}
