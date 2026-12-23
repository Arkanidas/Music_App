import { fetchAlbum } from '../api/library';
import { fetchArtistMix } from '../api/artists';
import { usePlayerStore } from '../store/playerStore';
import { Song } from '../types/music';
import { shuffled } from '../utils/shuffle';

// Fills the main queue: what keeps playing after a song or album you picked
// (see playerStore.ts for the difference with your own queue).

// Plays one song right away. After it come the rest of its album, and then
// other songs by the same artist.
export async function playSong(song: Song) {
  const sourceId = `song-${song.id}`;
  usePlayerStore.getState().playList([song], sourceId);
  // The song is already playing; what follows is looked up meanwhile. If
  // that fails (the Pi is offline), only this song plays.
  try {
    if (song.albumId) {
      const { songs } = await fetchAlbum(song.albumId);
      // From this song to the end of the album, then the part before it.
      const place = songs.findIndex(({ id }) => id === song.id);
      const rest = [...songs.slice(place + 1), ...songs.slice(0, place + 1)];
      add(rest, sourceId);
    }
    await addArtist(song.artistId, song.albumId, sourceId);
  } catch {}
}

// Plays an album, and then other songs by the same artist.
export async function playAlbumSongs(songs: Song[], albumId: string) {
  usePlayerStore.getState().playList(songs, albumId);
  try {
    if (songs.length > 0) await addArtist(songs[0].artistId, albumId, albumId);
  } catch {}
}

async function addArtist(artistId: string, albumId: string, sourceId: string) {
  // Something else was started meanwhile: no need to look any further.
  if (usePlayerStore.getState().sourceId !== sourceId) return;
  if (artistId) add(await fetchArtistMix(artistId, albumId), sourceId);
}

function add(songs: Song[], sourceId: string) {
  const { shuffle, addUpNext } = usePlayerStore.getState();
  addUpNext(shuffle ? shuffled(songs) : songs, sourceId);
}
