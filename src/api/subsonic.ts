import { PixelRatio } from 'react-native';
import { ServerInfo, useServerStore } from '../store/serverStore';

// The one file that talks to Navidrome. It speaks the Subsonic API: every
// call is http://<pi>:4533/rest/<method>, and every answer looks like
//   { "subsonic-response": { status: "ok", <the data> } }        or
//   { "subsonic-response": { status: "failed", error: { code, message } } }
//
// Each call must prove who you are. Sending the password every time would be
// unsafe, so Subsonic uses a token: t = md5(password + salt), with s = the
// salt (a random text). The Pi knows the password, does the same sum and
// compares. The token is made once, at login (see session.ts).

export type Credentials = Pick<
  ServerInfo,
  'address' | 'username' | 'salt' | 'token'
>;
type Value = string | number | boolean;
type Params = Record<string, Value | Value[] | undefined>;

const TIMEOUT_MS = 15_000;
const WRONG_LOGIN = 40;
export const NOT_FOUND = 70;

// The Pi answered, but said no. (No answer at all is a normal Error.)
export class SubsonicError extends Error {
  constructor(public code: number, message: string) {
    super(message);
  }
}

// Turns { id: 5, songIdToAdd: ['a', 'b'] } plus the login into
// "u=…&t=…&s=…&id=5&songIdToAdd=a&songIdToAdd=b".
function encode(login: Credentials, params: Params): string {
  const all: Params = {
    u: login.username,
    t: login.token,
    s: login.salt,
    v: '1.16.1', // the API version we speak
    c: 'musikapp', // the app's name, shown in Navidrome's list of players
    f: 'json',
    ...params,
  };
  return Object.entries(all)
    .flatMap(([key, value]) =>
      (Array.isArray(value) ? value : [value])
        .filter(item => item !== undefined)
        .map(item => `${key}=${encodeURIComponent(String(item))}`),
    )
    .join('&');
}

function currentLogin(): Credentials {
  const { server } = useServerStore.getState();
  if (!server) throw new Error('Not logged in');
  return server;
}

// Called when the Pi doesn't answer, to look whether it's still there, or at its
// other address (see server.ts).
let onNoAnswer = () => {};
export const whenNoAnswer = (action: () => void) => {
  onNoAnswer = action;
};

// Calls one Subsonic method and returns its data, e.g.
//   const { album } = await request<{ album: … }>('getAlbum', { id });
// Uses POST, so the token isn't part of the address and doesn't end up in
// server logs. `login` is only given by the login page.
export async function request<T = object>(
  method: string,
  params: Params = {},
  {
    login,
    timeout = TIMEOUT_MS,
  }: { login?: Credentials; timeout?: number } = {},
): Promise<T> {
  const user = login ?? currentLogin();
  // Give up after `timeout`, so a switched-off Pi doesn't hang the app.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeout);
  try {
    const response = await fetch(`${user.address}/rest/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: encode(user, params),
      signal: abort.signal,
    });
    const answer = (await response.json())['subsonic-response'];
    if (!answer) throw new Error('This is not a Navidrome server');
    if (answer.status !== 'ok') {
      const code: number = answer.error?.code ?? 0;
      // The password was changed on the server: back to the login page.
      if (code === WRONG_LOGIN && !login) {
        useServerStore.setState({ server: null });
      }
      throw new SubsonicError(code, answer.error?.message ?? 'Unknown error');
    }
    return answer as T;
  } catch (error) {
    if (!login && !(error instanceof SubsonicError)) onNoAnswer();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// ─── Addresses for pictures and music ───────────────────────────────────────
// <Image> and the audio player load these themselves, so here the login does
// go in the address. Never store or log these; keep the id instead.

// Covers are asked for in a few fixed sizes (in pixels), so the same picture
// is reused between pages instead of being downloaded in every size.
const COVER_SIZES = [200, 400, 800, 1200];

export function coverUrl(coverId: string, size: number): string | null {
  const { server } = useServerStore.getState();
  if (!server) return null;
  const pixels = PixelRatio.getPixelSizeForLayoutSize(size);
  const best =
    COVER_SIZES.find(s => s >= pixels) ?? COVER_SIZES[COVER_SIZES.length - 1];
  return `${server.address}/rest/getCoverArt?${encode(server, {
    id: coverId,
    size: best,
  })}`;
}

// The song itself. Normally the original file, exactly as it is on the Pi.
// `convert` asks the Pi to turn it into a 320 kbps mp3 first, for file types
// the phone can't play.
export function streamUrl(songId: string, convert: boolean): string {
  const login = currentLogin();
  return `${login.address}/rest/stream?${encode(login, {
    id: songId,
    ...(convert ? { format: 'mp3', maxBitRate: 320 } : { format: 'raw' }),
  })}`;
}

// The song to keep on the phone: always an mp3 of at most `bitrate` kbps, so
// every phone can play it and it doesn't take more room than you chose.
export const downloadUrl = (songId: string, bitrate: number): string => {
  const login = currentLogin();
  return `${login.address}/rest/stream?${encode(login, {
    id: songId,
    format: 'mp3',
    maxBitRate: bitrate,
  })}`;
};
