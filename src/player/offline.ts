import { useDownloadsStore } from '../store/downloadsStore';
import { setPlayRules } from '../store/playerStore';
import { useServerStore } from '../store/serverStore';
import { useToastStore } from '../store/toastStore';
import { Song } from '../types/music';

// Without the Pi, only downloaded songs can be played.

const isDownloaded = (id: string) => !!useDownloadsStore.getState().songs[id];
const isOffline = () => useServerStore.getState().pingMs === null;

export function refuse(song: Song) {
  useToastStore
    .getState()
    .showToast({ name: song.title, message: "isn't downloaded" });
}

// Teaches the player store this rule. `onChange` is called when other songs
// can be played than before: the Pi went away or came back, or a song was
// downloaded or deleted.
export function followOffline(onChange: () => void): () => void {
  setPlayRules({
    canPlay: song => !isOffline() || isDownloaded(song.id),
    // A moment later: the player store is still busy when it calls this.
    refuse: song => setTimeout(() => refuse(song), 0),
  });
  const stops = [
    useServerStore.subscribe((state, before) => {
      if ((state.pingMs === null) !== (before.pingMs === null)) onChange();
    }),
    useDownloadsStore.subscribe((state, before) => {
      if (state.songs !== before.songs) onChange();
    }),
  ];
  return () => stops.forEach(stop => stop());
}

// Whether a song is on the phone, and whether it can be played right now.
// Redraws the component when that changes.
export function useAvailable(songId: string) {
  const downloaded = useDownloadsStore(state => !!state.songs[songId]);
  const offline = useServerStore(state => state.pingMs === null);
  return { downloaded, available: downloaded || !offline };
}
