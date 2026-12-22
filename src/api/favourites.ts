// Favourite songs (the ♥ on the player page).
//
// ⚠️ PLACEHOLDER: these only wait a moment and pretend it worked. With the
// real server they call Navidrome's own favourites, which it keeps per user:
//   star?id=<songId>     → mark a song as a favourite
//   unstar?id=<songId>   → remove the mark
//   getStarred2          → all the user's favourites (songs come back with
//                          a "starred" date), to load them on start-up.
export async function setSongStarred(
  songId: string,
  starred: boolean,
): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 150));
  console.log(`(stub) ${starred ? 'star' : 'unstar'} ${songId}`);
}

// Following an artist. Navidrome has no "follow", so this uses its
// favourites for artists instead (star / unstar with artistId=…).
export async function setArtistStarred(
  artistId: string,
  starred: boolean,
): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 150));
  console.log(`(stub) ${starred ? 'star' : 'unstar'} artist ${artistId}`);
}
