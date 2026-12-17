// Sharing playlists with the other users on the same Pi.
//
// Navidrome already has this: every playlist has a "public" flag, and
// public playlists show up for every user on the server (in getPlaylists).
// So "Share my playlists" just sets that flag on all of your playlists:
//   GET /rest/getPlaylists                         → your playlists
//   GET /rest/updatePlaylist?playlistId=<id>&public=true|false   (for each)
// Playlists you make later get the flag when they're created:
//   GET /rest/createPlaylist?name=… then updatePlaylist …&public=<setting>
// Other people's shared playlists can then be shown on the Home page.

// ⚠️ PLACEHOLDER: pretends to update the playlists.
export async function setPlaylistsShared(_shared: boolean): Promise<void> {}
