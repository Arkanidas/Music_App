import { mapLimit } from '../utils/async';
import { fetchAlbum, getAlbumList } from './library';
import { request } from './subsonic';

// Tells Navidrome about listening ("scrobbling").
//  • finished = false: "now playing", shown in Navidrome's own activity list.
//  • finished = true: counts as a play. Navidrome adds 1 to the song's play
//    count for this user, which feeds Recently played, Popular on artist
//    pages, Quick picks and the total listening time.
export async function scrobble(
  songId: string,
  finished: boolean,
): Promise<void> {
  await request('scrobble', { id: songId, submission: finished });
}

// Seconds listened per album, kept while the app is open. The key includes
// the album's play count, so only albums played since last time are asked
// for again.
const known = new Map<string, number>();
const PAGE = 500;

// Total listening time = play count × length of every song, added up. The
// 'frequent' list has only albums that were played, so albums you never
// opened cost nothing.
export async function fetchListeningSeconds(): Promise<number> {
  const albums: { id: string; key: string }[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await getAlbumList('frequent', PAGE, { offset });
    const played = page.filter(album => (album.playCount ?? 0) > 0);
    albums.push(
      ...played.map(({ id, playCount }) => ({ id, key: `${id}:${playCount}` })),
    );
    if (played.length < PAGE) break;
  }
  const seconds = await mapLimit(albums, 6, async ({ id, key }) => {
    const before = known.get(key);
    if (before !== undefined) return before;
    const { songs } = await fetchAlbum(id);
    const total = songs.reduce(
      (sum, song) => sum + (song.playCount ?? 0) * song.duration,
      0,
    );
    known.set(key, total);
    return total;
  });
  return seconds.reduce((sum, s) => sum + s, 0);
}
