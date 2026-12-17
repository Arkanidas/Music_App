import type { CustomCover } from '../store/coverStore';

// Saving and loading custom playlist covers (colour + icon) on the server.
// Like library.ts, these are placeholders for now: they answer instantly
// and store nothing. When the Navidrome connection is added, only the
// insides of these two functions change.
//
// The plan for Navidrome: a playlist on Navidrome belongs to one user, so a
// cover stored *on the playlist* is automatically that user's cover. The
// Subsonic API has no field for a "colour + icon" cover, but each playlist
// has a comment, which the app can write with
//   GET /rest/updatePlaylist?playlistId=<id>&comment=<text>
// and read back with getPlaylists. The cover would be stored in it as a
// short tag, e.g. "[cover:#7A25D0,1f3c0]", next to the user's own comment.
// (Another option is to render the cover to a PNG and upload it as the
// playlist's image, if the server version supports that.) Which one is
// decided when the Subsonic client is written.

// Every custom cover the signed-in user has: playlist id → cover.
// Called when the app starts, so covers made on another phone show up too.
export async function fetchCustomCovers(): Promise<
  Record<string, CustomCover>
> {
  return {};
}

// Stores one playlist's cover on the server. A cover with neither a colour
// nor an icon means "back to the normal cover".
export async function uploadCustomCover(
  _playlistId: string,
  _cover: CustomCover,
): Promise<void> {}
