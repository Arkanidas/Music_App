import { lyricsFile } from '../downloads/files';
import { Song } from '../types/music';
import { LyricLine, parseLrc, parseWordFile, withEnds } from '../utils/lyrics';
import { request } from './subsonic';

// Finds the lyrics of a song:
//  1. on this phone, if they were shown before;
//  2. on your Pi, if the music has lyrics with times;
//  3. at LRCLIB (lrclib.net), a free and open lyrics site. It only gets the
//     song's title and artist, and only when the Lyrics panel is open.

export type Lyrics = {
  lines: LyricLine[]; // with times; empty if only the text is known
  plain?: string; // the text without times
  instrumental?: boolean; // nobody sings
};

const LRCLIB = 'https://lrclib.net/api/search';
const TIMEOUT_MS = 15_000;
// The times are only right for the same version of the song, and that has the
// same length (in seconds, about).
const SAME_LENGTH = 3;

// null: nobody has them. Throws when there's no connection.
export async function fetchLyrics(song: Song): Promise<Lyrics | null> {
  const file = lyricsFile(song.id);
  try {
    if (file.exists) return JSON.parse(await file.text());
  } catch {} // half a file: get them again
  const lyrics =
    (await fromPi(song).catch(() => null)) ?? (await fromLrclib(song));
  // Kept, so they also show without internet.
  if (lyrics) {
    try {
      await file.write(JSON.stringify(lyrics));
    } catch {}
  }
  return lyrics;
}

async function fromPi(song: Song): Promise<Lyrics | null> {
  const { lyricsList } = await request<{
    lyricsList?: {
      structuredLyrics?: {
        synced: boolean;
        offset?: number; // ms; more than 0 = everything earlier
        line?: { start?: number; value: string }[];
      }[];
    };
  }>('getLyricsBySongId', { id: song.id });
  const timed = lyricsList?.structuredLyrics?.find(({ synced }) => synced);
  if (!timed?.line?.length) return null;
  const lines = withEnds(
    timed.line.map(({ start = 0, value }) => ({
      start: (start - (timed.offset ?? 0)) / 1000,
      text: value.trim(),
    })),
  );
  return lines.length > 0 ? { lines } : null;
}

// ─── LRCLIB ─────────────────────────────────────────────────────────────────

export type LrclibResult = {
  trackName: string;
  duration: number;
  instrumental: boolean;
  hasWordSync?: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
  lyricsfile?: string | null; // with a time for every word, if hasWordSync
};

async function fromLrclib(song: Song): Promise<Lyrics | null> {
  const title = cleanTitle(song.title);
  // First with all the artists; LRCLIB often only knows the first one.
  const artists = new Set([song.artist, firstArtist(song.artist)]);
  let second: Lyrics | null = null; // text without times: better than nothing
  for (const artist of artists) {
    const found = pickLyrics(await search(title, artist), title, song.duration);
    if (found && (found.lines.length > 0 || found.instrumental)) return found;
    second ??= found;
  }
  return second;
}

async function search(title: string, artist: string): Promise<LrclibResult[]> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const query = `track_name=${encodeURIComponent(
      title,
    )}&artist_name=${encodeURIComponent(artist)}`;
    const response = await fetch(`${LRCLIB}?${query}`, {
      signal: abort.signal,
    });
    if (!response.ok) throw new Error(`LRCLIB answered ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// "Wake Me Up (feat. Justice)" → "Wake Me Up", "Please Don't Go - Radio Edit" →
// "Please Don't Go". The length tells the versions apart.
export const cleanTitle = (title: string): string =>
  title
    .replace(/\s*[([](feat|ft|with)\b[^)\]]*[)\]]/gi, '')
    .replace(/\s+(feat|ft)\.\s.*$/i, '')
    .replace(/\s+-\s.*$/, '')
    .trim() || title;

// "The Weeknd/Justice" → "The Weeknd"
export const firstArtist = (artist: string): string =>
  artist.split(/\s*[/;,•]\s*|\s+(?:feat|ft)\.?\s+/i)[0] || artist;

// The best answer: the same song and length, with times per word if possible,
// then with times per line, then only the text.
export function pickLyrics(
  results: LrclibResult[],
  title: string,
  duration: number,
): Lyrics | null {
  const letters = (text: string) =>
    text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const wanted = letters(title);
  const same = results.filter(({ trackName }) =>
    letters(trackName).startsWith(wanted),
  );
  const off = (result: LrclibResult) => Math.abs(result.duration - duration);
  const fits = same
    .filter(result => off(result) <= SAME_LENGTH)
    .sort((a, b) => off(a) - off(b));
  for (const { hasWordSync, lyricsfile } of fits) {
    const lines = hasWordSync && lyricsfile ? parseWordFile(lyricsfile) : [];
    if (lines.length > 0) return { lines };
  }
  for (const { syncedLyrics } of fits) {
    const lines = syncedLyrics ? parseLrc(syncedLyrics) : [];
    if (lines.length > 0) return { lines };
  }
  if (fits[0]?.instrumental) return { lines: [], instrumental: true };
  const plain = [...fits, ...same].find(r => r.plainLyrics)?.plainLyrics;
  return plain ? { lines: [], plain } : null;
}
