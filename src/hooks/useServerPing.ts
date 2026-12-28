import { useEffect } from 'react';
import { AppState } from 'react-native';
import { checkServer } from '../api/server';
import { addressesOf, useServerStore } from '../store/serverStore';

const INTERVAL_MS = 30_000;

// Keeps the ping to the Pi up to date: checks right away, every 30 seconds,
// and whenever the app comes back to the foreground. Used once, in App.tsx;
// screens read the result from the server store.
export function useServerPing() {
  const user = useServerStore(state => state.server?.token);
  useEffect(() => {
    if (!user) return; // not logged in: nothing to ping
    // With two addresses, first find out which one works here, right away: the
    // rest of the app is waiting for it.
    const { server } = useServerStore.getState();
    if (server && addressesOf(server).away) checkServer();

    // The first check waits a few seconds. Right after start-up the app is
    // still busy loading, so the answer would be handled late and the ping
    // would look far too slow. Until then, Settings shows "Checking…".
    const first = setTimeout(checkServer, 3000);
    const timer = setInterval(checkServer, INTERVAL_MS);
    // AppState says when the app goes to the background ("background") and
    // comes back ("active"). Coming back is when the network may have
    // changed, e.g. after leaving the house.
    // (Here too it waits a moment, for the app to finish waking up.)
    let resumed: ReturnType<typeof setTimeout> | undefined;
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') {
        clearTimeout(resumed);
        resumed = setTimeout(checkServer, 1000);
      }
    });

    return () => {
      clearTimeout(first);
      clearTimeout(resumed);
      clearInterval(timer);
      listener.remove();
    };
  }, [user]);
}
