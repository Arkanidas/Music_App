// Listening statistics, read from Navidrome instead of a database of our own.
//
// How Navidrome knows what you listened to: when a song has been played,
// the app reports it with the Subsonic "scrobble" call:
//   GET /rest/scrobble?id=<songId>&submission=true
// Navidrome then adds 1 to that song's play count, for this user only.
// (The player will do this once real playback is added.)
//
// Total listening time = for every song: play count × song length, added
// up. Songs and their play counts come from
//   GET /rest/search3?query=""&songCount=500&songOffset=0,500,1000,…
// (an empty search lists every song, 500 at a time). It counts whole plays,
// so a song skipped halfway still counts fully once it was scrobbled.

// ⚠️ PLACEHOLDER: 126 h 42 min, like the design.
export async function fetchListeningSeconds(): Promise<number> {
  return 126 * 3600 + 42 * 60;
}
