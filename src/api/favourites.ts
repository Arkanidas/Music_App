import { request } from './subsonic';

// Favourite songs (the ♥ on the player page). Navidrome keeps them per user.
export async function setSongStarred(
  songId: string,
  starred: boolean,
): Promise<void> {
  await request(starred ? 'star' : 'unstar', { id: songId });
}

// Following an artist. Navidrome has no "follow", so this uses its
// favourites for artists instead.
export async function setArtistStarred(
  artistId: string,
  starred: boolean,
): Promise<void> {
  await request(starred ? 'star' : 'unstar', { artistId });
}
