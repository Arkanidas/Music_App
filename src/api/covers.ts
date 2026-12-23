import type { CustomCover } from '../store/coverStore';
import { getPlaylists, LIKED_ID } from './library';
import { request } from './subsonic';

// Saving and loading custom playlist covers (colour + icon) on the server.
//
// Subsonic has no field for such a cover, but every playlist has a comment.
// The cover is stored in it as a short tag, "[cover:#7A25D0,1f3c0]", next to
// whatever comment the user wrote. So it belongs to the playlist, and shows
// up on every phone the user logs in on.
const TAG = /\s*\[cover:([^,\]]*),([^\]]*)\]/;

// Every custom cover on the server: playlist id → cover.
export async function fetchCustomCovers(): Promise<
  Record<string, CustomCover>
> {
  const covers: Record<string, CustomCover> = {};
  for (const { id, comment } of await getPlaylists()) {
    const tag = comment?.match(TAG);
    if (tag)
      covers[id] = { background: tag[1] || null, iconId: tag[2] || null };
  }
  return covers;
}

// Stores one playlist's cover on the server. A cover with neither a colour
// nor an icon means "back to the normal cover", so the tag is removed.
export async function uploadCustomCover(
  playlistId: string,
  { background, iconId }: CustomCover,
): Promise<void> {
  // Liked Songs isn't a playlist on the server: its cover stays on the phone.
  if (playlistId === LIKED_ID) return;
  const playlist = (await getPlaylists()).find(p => p.id === playlistId);
  if (!playlist) throw new Error('The playlist is gone');
  const own = (playlist.comment ?? '').replace(TAG, '');
  const tag =
    background || iconId ? ` [cover:${background ?? ''},${iconId ?? ''}]` : '';
  await request('updatePlaylist', {
    playlistId,
    comment: (own + tag).trim(),
  });
}
