import { File } from 'expo-file-system';
import { fetchPlaylist, LIKED_ID, PlaylistWithSongs } from '../api/library';
import { checkServer } from '../api/server';
import { coverUrl, downloadUrl } from '../api/subsonic';
import {
  useDownloadProgress,
  useDownloadsStore,
  wantedSongs,
} from '../store/downloadsStore';
import { useFavouritesStore } from '../store/favouritesStore';
import { usePlaylistStore } from '../store/playlistStore';
import { useServerStore } from '../store/serverStore';
import { DOWNLOAD_BITRATE, useSettingsStore } from '../store/settingsStore';
import { useToastStore } from '../store/toastStore';
import { Song } from '../types/music';
import { coverFile, deleteFile, makeFolders, songFile } from './files';

// Downloads playlists and single songs. There's no list of "songs to do": every
// song that should be on the phone (see wantedSongs) and isn't, is still to do. So it also
// carries on by itself after the app was closed, when the Pi is back, and
// when a song is added to the playlist.

const AT_ONCE = 2; // more would only make the Pi slower
const MAX_TRIES = 3;
const COVER_SIZE = 270; // big enough for the player page
// A real song is never this small: it's an error message from the Pi.
const MIN_BYTES = 10_000;

// Albums are downloaded like playlists. Their id starts with this, because the
// Pi doesn't know them as a playlist.
const ALBUM = 'album-';
export const albumPageId = (albumId: string) => ALBUM + albumId;

const busy = new Map<string, AbortController>(); // song id → its stop button
const tries = new Map<string, number>(); // how often a song went wrong

const downloads = () => useDownloadsStore.getState();
const isOffline = () => useServerStore.getState().pingMs === null;

// ─── For the pages ──────────────────────────────────────────────────────────

export function downloadPlaylist(playlist: PlaylistWithSongs) {
  const ids = playlist.songs.map(song => song.id);
  ids.forEach(id => tries.delete(id)); // a fresh start
  useDownloadsStore.setState(({ skipped }) => ({
    skipped: without(skipped, ids),
  }));
  keep(playlist);
}

// Stops downloading a playlist and deletes its songs from the phone, except
// the ones that are also in another downloaded playlist, or that you downloaded
// one by one.
export function removeDownload(playlistId: string) {
  const playlist = downloads().playlists[playlistId];
  useDownloadsStore.setState(({ playlists }) => ({
    playlists: without(playlists, [playlistId]),
  }));
  if (playlist) keepPage(playlist);
  tidy();
}

// Downloads one song. `playlist` is the page it was picked on.
export function downloadSong(song: Song, playlist: PlaylistWithSongs) {
  tries.delete(song.id);
  useDownloadsStore.setState(({ skipped }) => ({
    skipped: without(skipped, [song.id]),
  }));
  // Already part of a downloaded playlist: then it belongs to that again.
  if (!wantedSongs(downloads()).some(({ id }) => id === song.id)) {
    useDownloadsStore.setState(({ singles }) => ({
      singles: { ...singles, [song.id]: song },
    }));
  }
  keepPage(playlist);
  work();
}

// Deletes one song from the phone, or stops downloading it. A downloaded
// playlist it's in stays downloaded, without this song.
export function removeSong(songId: string) {
  const { playlists, singles, skipped, pages } = downloads();
  const isIn = (playlist: PlaylistWithSongs) =>
    playlist.songs.some(({ id }) => id === songId);
  const nowSkipped = Object.values(playlists).some(isIn)
    ? { ...skipped, [songId]: true as const }
    : skipped;
  // Was it the last one? Then the playlist isn't downloaded any more.
  const empty = Object.values(playlists).filter(
    playlist => isIn(playlist) && playlist.songs.every(s => nowSkipped[s.id]),
  );
  useDownloadsStore.setState({
    singles: without(singles, [songId]),
    skipped: nowSkipped,
    playlists: without(
      playlists,
      empty.map(({ id }) => id),
    ),
  });
  Object.values(pages).forEach(keepPage);
  tidy();
}

// Remembers the page of a playlist that isn't downloaded itself, as long as
// there's a single in it.
export function keepPage(playlist: PlaylistWithSongs) {
  const { playlists, singles, pages } = downloads();
  const isNeeded =
    !playlists[playlist.id] && playlist.songs.some(({ id }) => singles[id]);
  if (isNeeded) {
    useDownloadsStore.setState({
      pages: { ...pages, [playlist.id]: playlist },
    });
  } else if (pages[playlist.id]) {
    useDownloadsStore.setState({ pages: without(pages, [playlist.id]) });
  }
}

// Call this with every fresh copy of a playlist: if it's downloaded, new songs
// are downloaded too, and removed ones deleted.
export function updateDownload(playlist: PlaylistWithSongs) {
  if (downloads().playlists[playlist.id]) keep(playlist);
  else keepPage(playlist);
}

// Deletes everything: for logging out.
export function removeAllDownloads() {
  useDownloadsStore.setState({
    playlists: {},
    singles: {},
    skipped: {},
    pages: {},
  });
  tidy();
}

function keep(playlist: PlaylistWithSongs) {
  useDownloadsStore.setState(({ playlists }) => ({
    playlists: { ...playlists, [playlist.id]: playlist },
  }));
  keepPage(playlist); // not needed now
  tidy();
  work();
  if (playlist.coverArt && !isOffline()) downloadCover(playlist.coverArt);
}

// ─── Downloading ────────────────────────────────────────────────────────────

// Starts the next songs, until enough of them are busy.
function work() {
  if (isOffline() || !useServerStore.getState().server) return;
  for (const song of wantedSongs(downloads())) {
    if (busy.size >= AT_ONCE) return;
    const failed = (tries.get(song.id) ?? 0) >= MAX_TRIES;
    if (!downloads().songs[song.id] && !busy.has(song.id) && !failed) {
      download(song);
    }
  }
}

async function download(song: Song) {
  const stop = new AbortController();
  busy.set(song.id, stop);
  const file = songFile(song.id);
  try {
    const bitrate =
      DOWNLOAD_BITRATE[useSettingsStore.getState().downloadQuality];
    // The Pi often converts while sending, and then can't say how big the file
    // will be. The length and bitrate of the song give a good guess.
    const guess = (song.duration * bitrate * 1000) / 8;
    let shown = 0;
    await File.downloadFileAsync(downloadUrl(song.id, bitrate), file, {
      idempotent: true, // replaces what's left of an earlier try
      signal: stop.signal,
      onProgress: ({ bytesWritten, totalBytes }) => {
        const size = totalBytes > 0 ? totalBytes : guess;
        const part = size > 0 ? Math.min(0.99, bytesWritten / size) : 0;
        if (part - shown < 0.04 || stop.signal.aborted) return;
        shown = part;
        setProgress(song.id, part);
      },
    });
    if (stop.signal.aborted) throw new Error('Stopped');
    if ((file.size ?? 0) < MIN_BYTES) throw new Error('Not a song');
    if (song.coverArt) await downloadCover(song.coverArt);
    // Only now does it count as downloaded, so half a file never does.
    if (stop.signal.aborted) throw new Error('Stopped');
    useDownloadsStore.setState(({ songs }) => ({
      songs: { ...songs, [song.id]: true },
    }));
  } catch {
    // Not if it was stopped and started again: that file is someone else's.
    if ((busy.get(song.id) ?? stop) === stop) {
      try {
        deleteFile(file);
      } catch {}
    }
    if (!stop.signal.aborted) await wentWrong(song);
  } finally {
    // Unless it was stopped and started again in the meantime.
    if (busy.get(song.id) === stop) {
      busy.delete(song.id);
      setProgress(song.id, null);
    }
    work();
  }
}

// Without the Pi there's nothing to do but wait: startDownloader carries on when
// it's back. Otherwise the song is tried again a few times.
async function wentWrong(song: Song) {
  await checkServer();
  if (isOffline()) return;
  const count = (tries.get(song.id) ?? 0) + 1;
  tries.set(song.id, count);
  if (count === MAX_TRIES) {
    useToastStore
      .getState()
      .showToast({ name: song.title, message: "couldn't be downloaded" });
  }
}

// A song without its cover is still fine, so this never fails.
async function downloadCover(id: string) {
  if (downloads().covers[id]) return;
  const file = coverFile(id);
  try {
    const url = coverUrl(id, COVER_SIZE);
    if (!url) return;
    await File.downloadFileAsync(url, file, { idempotent: true });
    useDownloadsStore.setState(({ covers }) => ({
      covers: { ...covers, [id]: true },
    }));
    tidy(); // in case the download was stopped in the meantime
  } catch {
    try {
      deleteFile(file);
    } catch {}
  }
}

function setProgress(songId: string, part: number | null) {
  useDownloadProgress.setState(({ songs }) => ({
    songs:
      part === null ? without(songs, [songId]) : { ...songs, [songId]: part },
  }));
}

// ─── Keeping it tidy ────────────────────────────────────────────────────────

// Stops and deletes everything that isn't needed any more.
function tidy() {
  // A song only has to be skipped while it's in a downloaded playlist.
  const { playlists, skipped } = downloads();
  const inPlaylists = new Set(
    Object.values(playlists).flatMap(({ songs }) => songs.map(s => s.id)),
  );
  const old = Object.keys(skipped).filter(id => !inPlaylists.has(id));
  if (old.length > 0) {
    useDownloadsStore.setState({ skipped: without(skipped, old) });
  }

  const wanted = wantedSongs(downloads());
  const songIds = new Set(wanted.map(song => song.id));
  const coverIds = new Set([
    ...wanted.map(song => song.coverArt),
    ...Object.values(downloads().playlists).map(p => p.coverArt),
  ]);
  for (const [id, stop] of busy) {
    if (songIds.has(id)) continue;
    stop.abort();
    busy.delete(id);
    setProgress(id, null);
  }
  const { songs, covers } = downloads();
  const oldSongs = Object.keys(songs).filter(id => !songIds.has(id));
  const oldCovers = Object.keys(covers).filter(id => !coverIds.has(id));
  if (oldSongs.length + oldCovers.length === 0) return;
  // First out of the administration, so nothing uses a file that's gone.
  useDownloadsStore.setState({
    songs: without(songs, oldSongs),
    covers: without(covers, oldCovers),
  });
  for (const file of [...oldSongs.map(songFile), ...oldCovers.map(coverFile)]) {
    try {
      deleteFile(file);
    } catch {}
  }
}

function without<T>(all: Record<string, T>, ids: string[]) {
  const rest = { ...all };
  ids.forEach(id => delete rest[id]);
  return rest;
}

// A file that turns out to be missing or broken: get it again.
export function forgetSong(id: string) {
  useDownloadsStore.setState(({ songs }) => ({ songs: without(songs, [id]) }));
  try {
    deleteFile(songFile(id));
  } catch {}
  work();
}

// ─── Following the playlists on the Pi ──────────────────────────────────────

// What each downloaded playlist looked like when it was last fetched.
const seen = new Map<string, string>();

// Gets the downloaded playlists again that changed since last time, also when
// their page isn't open.
async function followPlaylists() {
  if (isOffline()) return;
  const { list, revision } = usePlaylistStore.getState();
  const likes = useFavouritesStore.getState();
  for (const id of Object.keys(downloads().playlists)) {
    if (id.startsWith(ALBUM)) continue; // AlbumScreen keeps those up to date
    const version =
      id === LIKED_ID
        ? `${likes.revision}/${Object.keys(likes.songIds).length}`
        : `${revision[id] ?? 0}/${list.find(p => p.id === id)?.changed}`;
    if (seen.get(id) === version) continue;
    seen.set(id, version);
    try {
      const playlist = await fetchPlaylist(id);
      if (playlist) updateDownload(playlist);
      else removeDownload(id); // deleted on the Pi
    } catch {
      seen.delete(id); // no answer: look again next time
    }
  }
}

// Called once, in App.tsx, and returns a function that stops it.
export function startDownloader(): () => void {
  const stops: (() => void)[] = [];
  let stopped = false;
  const start = () => {
    if (stopped) return;
    makeFolders();
    // In case files disappeared: those songs aren't downloaded any more.
    const { songs, covers } = downloads();
    useDownloadsStore.setState({
      songs: without(
        songs,
        Object.keys(songs).filter(id => !songFile(id).exists),
      ),
      covers: without(
        covers,
        Object.keys(covers).filter(id => !coverFile(id).exists),
      ),
    });
    work();
    stops.push(
      usePlaylistStore.subscribe((state, before) => {
        if (state.list !== before.list || state.revision !== before.revision) {
          followPlaylists();
        }
      }),
      useFavouritesStore.subscribe((state, before) => {
        if (
          state.revision !== before.revision ||
          state.songIds !== before.songIds
        ) {
          followPlaylists();
        }
      }),
      // The Pi is back: carry on.
      useServerStore.subscribe((state, before) => {
        if (before.pingMs == null && state.pingMs != null) {
          followPlaylists();
          work();
        }
      }),
    );
  };
  // The administration has to be read from the phone first.
  const { hasHydrated, onFinishHydration } = useDownloadsStore.persist;
  if (hasHydrated()) start();
  else stops.push(onFinishHydration(start));
  return () => {
    stopped = true;
    stops.forEach(stop => stop());
    busy.forEach(stop => stop.abort());
  };
}
