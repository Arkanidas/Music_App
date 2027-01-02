import { Album, Song } from '../types/music';

// The Pi cuts albums into pieces. Songs with a guest have "50 Cent/Olivia" as
// their artist, and for the Pi that's someone else than "50 Cent". So it makes
// two albums called "The Massacre", one for each of them. The functions here
// recognise the pieces and put them back together.

// What can stand between two artists in "50 Cent/Olivia" or "Eminem feat. Dido".
const BETWEEN = '[/;,•|&]|\\s(?:x|vs\\.?|feat\\.?|ft\\.?)\\s';
// Cover versions: "Made famous by Lady Gaga" belongs on Lady Gaga's page.
const BEFORE = 'made famous by\\s';

const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

// Is this artist one of the names? "Lloyd Banks/50 Cent" → yes for 50 Cent,
// but "Queen Latifah" isn't Queen: it has to be the whole name.
export function isCredited(names: string, artist: string): boolean {
  if (same(names, artist)) return true;
  const name = artist.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(
    `(?:^|${BETWEEN}|${BEFORE})\\s*${name}\\s*(?:$|${BETWEEN})`,
    'i',
  ).test(names);
}

// Puts albums with the same name together: one list of pieces per album.
export function groupByName<T extends { name: string }>(pieces: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const piece of pieces) {
    const key = piece.name.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), piece]);
  }
  return [...groups.values()];
}

// Makes one album of its pieces. The biggest piece gives the name, cover and
// year; the songs go back in their order on the album. Files without a track
// number are in order of title, like the Pi does it.
export function joinPieces(pieces: Album[]): Album {
  const main = pieces.reduce((a, b) => (b.songCount > a.songCount ? b : a));
  const songs = withoutCopies(pieces.flatMap(piece => piece.songs));
  if (pieces.length > 1) {
    songs.sort(
      (a, b) =>
        (a.disc ?? 1) - (b.disc ?? 1) ||
        a.track - b.track ||
        a.title.localeCompare(b.title),
    );
  }
  return {
    ...main,
    songs,
    songCount: songs.length,
    duration: songs.reduce((sum, song) => sum + song.duration, 0),
  };
}

// The same song can be on the Pi twice, e.g. also in a playlist's folder.
function withoutCopies(songs: Song[]): Song[] {
  const seen = new Set<string>();
  return songs.filter(song => {
    const { track, title, artist, duration } = song;
    const key = [track, title, artist, duration].join('/').toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Songs on an album that are only by someone else ("You Without Me" by Brandi
// Carlile, on an album with Elton John) are a piece too. But another album can
// have the same name, so a piece has to fit in: it's smaller than the album,
// and none of its songs are already there, or have a place that's taken.
export function fillGaps(album: Album, others: Album[]): Album {
  const place = (song: Song) => `${song.disc ?? 1}/${song.track}`;
  const title = (song: Song) => song.title.toLowerCase();
  const places = new Set(album.songs.filter(song => song.track > 0).map(place));
  const titles = new Set(album.songs.map(title));
  const fitting = others.filter(({ songs }) => {
    const fits =
      songs.length < album.songs.length &&
      songs.every(song => !places.has(place(song)) && !titles.has(title(song)));
    if (fits) {
      songs.forEach(song => titles.add(title(song)));
      songs.forEach(song => song.track > 0 && places.add(place(song)));
    }
    return fits;
  });
  if (fitting.length === 0) return album;
  const { songs, songCount, duration } = joinPieces([album, ...fitting]);
  return { ...album, songs, songCount, duration };
}
