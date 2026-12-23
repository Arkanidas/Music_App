import { useServerStore } from '../store/serverStore';
import { request } from './subsonic';

// Is the Pi there, and how fast does it answer? Subsonic's "ping" call does
// nothing except answer, so timing it gives the round-trip time.

const TIMEOUT_MS = 5000; // no answer after this long counts as "no reply"
const ATTEMPTS = 3;

// Pings the Pi 3 times in a row and returns the fastest round-trip time in
// milliseconds, or null if it never answered (offline, wrong address, …).
// Taking the fastest of a few filters out one-off delays, like a Wi-Fi
// hiccup or the app being busy for a moment, so the number shows how fast
// the connection really is.
export async function pingServer(): Promise<number | null> {
  let best: number | null = null;
  for (let i = 0; i < ATTEMPTS; i++) {
    const started = Date.now();
    try {
      await request('ping', {}, { timeout: TIMEOUT_MS });
      const ms = Date.now() - started;
      best = best === null ? ms : Math.min(best, ms);
    } catch {
      // No answer this time: try again. If the first try timed out, the
      // Pi is almost certainly offline, so don't wait 5 s two more times.
      if (best === null) return null;
    }
  }
  return best;
}

let running: Promise<void> | null = null;

// Pings the Pi and puts the result in the server store, where every screen
// reads it. When that changes from offline to online, App.tsx loads the
// library again. If a check is already running, this waits for that one, so
// an older, slower check can't overwrite a newer result.
export function checkServer(): Promise<void> {
  running ??= pingServer()
    .then(ms => useServerStore.getState().setPing(ms))
    .finally(() => {
      running = null;
    });
  return running;
}
