// Changing which songs are in a playlist.
//
// ⚠️ PLACEHOLDER: only waits a moment and pretends it worked. With the real
// server this calls Navidrome's updatePlaylist:
//   updatePlaylist?playlistId=<id>&songIdToAdd=<songId>
//   updatePlaylist?playlistId=<id>&songIndexToRemove=<position>
// (removing goes by position, so the playlist is loaded first to find it).
export async function setSongInPlaylist(
  playlistId: string,
  songId: string,
  included: boolean,
): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 150));
  console.log(
    `(stub) ${included ? 'add' : 'remove'} ${songId}, playlist ${playlistId}`,
  );
}
