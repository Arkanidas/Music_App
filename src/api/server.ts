import { useServerStore } from '../store/serverStore';

// Talking to the Pi itself: is it there, and how fast does it answer?
//
// Navidrome speaks the Subsonic API, which has a "ping" call that does
// nothing except answer. Timing it gives the round-trip time to the Pi:
//   GET http://<pi>:4533/rest/ping?u=<user>&t=<token>&s=<salt>&v=1.16.1&c=musikapp&f=json
// Until the login page exists there's no address or password to use, so
// the request below is simulated with a short wait.

const TIMEOUT_MS = 5000; // no answer after this long counts as "no reply"

const ATTEMPTS = 3;

// Pings the Pi 3 times in a row and returns the fastest round-trip time in
// milliseconds, or null if it never answered (offline, wrong address, …).
// Taking the fastest of a few filters out one-off delays, like a Wi-Fi
// hiccup or the app being busy for a moment, so the number shows how fast
// the connection really is.
export async function pingServer(): Promise<number | null> {
  const { address } = useServerStore.getState().server;
  let best: number | null = null;
  for (let i = 0; i < ATTEMPTS; i++) {
    const started = Date.now();
    try {
      await withTimeout(sendPing(address), TIMEOUT_MS);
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

// ⚠️ PLACEHOLDER: waits 20–45 ms, like a Pi on the home Wi-Fi would.
// The real version: fetch(`${address}/rest/ping?…`) and check that the
// answer says status "ok".
async function sendPing(_address: string): Promise<void> {
  await new Promise<void>(resolve =>
    setTimeout(resolve, 20 + Math.random() * 25),
  );
}

// Rejects if `promise` takes longer than `ms`.
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      value => {
        clearTimeout(timer);
        resolve(value);
      },
      error => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
