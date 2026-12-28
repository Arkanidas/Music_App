import { Addresses, addressesOf, useServerStore } from '../store/serverStore';
import { wait } from '../utils/wait';
import { request, whenNoAnswer } from './subsonic';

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

// ─── Which address ──────────────────────────────────────────────────────────

const PROBE_TIMEOUT_MS = 5000;
// How long the address in use may take before the other one is tried too.
const HEAD_START_MS = 1000;

// Is there a Navidrome at this address? Asks without the login, so on someone
// else's Wi-Fi the login isn't sent to whatever has the Pi's address there.
export async function answers(address: string): Promise<boolean> {
  const abort = new AbortController();
  let isDone = false;
  wait(PROBE_TIMEOUT_MS).then(() => !isDone && abort.abort());
  try {
    const response = await fetch(
      `${address}/rest/ping?v=1.16.1&c=musikapp&f=json`,
      { signal: abort.signal },
    );
    const answer = (await response.json())['subsonic-response'];
    return answer?.type === 'navidrome';
  } catch {
    return false;
  } finally {
    isDone = true;
  }
}

// Makes sure the app uses an address that works: stays with the one in use if
// that answers, and otherwise switches to the other one. Returns false if
// neither answers.
async function chooseAddress(): Promise<boolean> {
  const { server } = useServerStore.getState();
  if (!server) return false;
  const { home, away } = addressesOf(server);
  const other = server.address === home ? away : home;
  if (!other) return true; // nothing to choose: just ping it

  const current = answers(server.address);
  const isQuick = await Promise.race([
    current,
    wait(HEAD_START_MS).then(() => false),
  ]);
  if (isQuick) return true;

  // The first one that answers.
  const found = await new Promise<string | null>(done => {
    const tries = [
      current.then(ok => ok && done(server.address)),
      answers(other).then(ok => ok && done(other)),
    ];
    Promise.all(tries).then(() => done(null));
  });
  const now = useServerStore.getState().server;
  // Unless you logged out or changed the addresses in the meantime.
  if (found && now === server && found !== server.address) {
    useServerStore.setState({ server: { ...server, address: found } });
  }
  return found !== null;
}

// Changes the addresses, from the Connection page.
export function saveAddresses(addresses: Addresses) {
  const { server } = useServerStore.getState();
  if (!server) return;
  const { home, away } = addresses;
  const stays = server.address === home || server.address === away;
  useServerStore.setState({
    server: { ...server, addresses, address: stays ? server.address : home },
  });
  checkServer();
}

// ─── Checking ───────────────────────────────────────────────────────────────

let running: Promise<void> | null = null;

// Finds the Pi, pings it and puts the result in the server store, where every
// screen reads it. When that changes from offline to online, App.tsx loads the
// library again. If a check is already running, this waits for that one, so
// an older, slower check can't overwrite a newer result.
export function checkServer(): Promise<void> {
  running ??= chooseAddress()
    .then(isThere => (isThere ? pingServer() : null))
    .then(ms => useServerStore.getState().setPing(ms))
    .finally(() => {
      running = null;
    });
  return running;
}

// Something the app asked the Pi got no answer: look right away, instead of at
// the next check. So leaving the house is noticed at once.
whenNoAnswer(checkServer);
