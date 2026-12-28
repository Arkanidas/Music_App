import { checkServer, saveAddresses } from '../src/api/server';
import { request } from '../src/api/subsonic';
import { ServerInfo, useServerStore } from '../src/store/serverStore';
import { cleanAddress, isSafe } from '../src/utils/address';

// Finding the Pi at home and away from home (see api/server.ts).

jest.mock('expo-secure-store', () => ({
  getItem: () => null,
  setItem: () => {},
  deleteItemAsync: async () => {},
}));
jest.mock('../modules/sound-meter', () => ({ default: null }));

const HOME = 'http://192.168.0.37:4533';
const AWAY = 'http://100.101.102.103:4533';

// Who answers at which address right now; everything else gives no answer.
let network: Record<string, 'pi' | 'slow pi' | 'other'> = {};
const calls: { url: string; hasLogin: boolean }[] = [];
const sleep = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

beforeEach(() => {
  calls.length = 0;
  globalThis.fetch = (async (url: string, options?: { body?: string }) => {
    calls.push({ url, hasLogin: `${url}${options?.body}`.includes('secret') });
    const who = network[new URL(url).origin];
    if (who === 'slow pi') await sleep(1500);
    if (!who) throw new TypeError('Network request failed');
    if (who === 'other') return { json: async () => ({ hello: 'router' }) };
    return {
      json: async () => ({
        'subsonic-response': { status: 'ok', type: 'navidrome' },
      }),
    };
  }) as unknown as typeof fetch;
});

const logIn = (address: string, more: Partial<ServerInfo> = {}) =>
  useServerStore.setState({
    server: {
      name: 'Raspberry Pi',
      username: 'me',
      salt: 'salt',
      token: 'secret',
      address,
      addresses: { home: HOME, away: AWAY },
      ...more,
    },
    pingMs: undefined,
  });
const state = () => {
  const { server, pingMs } = useServerStore.getState();
  return { address: server?.address, online: pingMs !== null };
};

test('at home it stays at the home address', async () => {
  network = { [HOME]: 'pi', [AWAY]: 'pi' };
  logIn(HOME);
  await checkServer();
  expect(state()).toEqual({ address: HOME, online: true });
});

test('leaving home and coming back: it switches by itself', async () => {
  network = { [AWAY]: 'pi' };
  logIn(HOME);
  await checkServer();
  expect(state()).toEqual({ address: AWAY, online: true });
  network = { [HOME]: 'pi' }; // home again, with Tailscale off
  await checkServer();
  expect(state()).toEqual({ address: HOME, online: true });
});

test('a slow Pi is not mistaken for one that is gone', async () => {
  network = { [HOME]: 'slow pi' };
  logIn(HOME);
  await checkServer();
  expect(state()).toEqual({ address: HOME, online: true });
}, 15_000);

test('no answer anywhere: offline, and the address stays', async () => {
  network = {};
  logIn(HOME);
  await checkServer();
  expect(state()).toEqual({ address: HOME, online: false });
});

test('the login is not sent to something else with the same address', async () => {
  network = { [HOME]: 'other', [AWAY]: 'pi' };
  logIn(HOME);
  await checkServer();
  expect(state().address).toBe(AWAY);
  const leaked = calls.filter(c => c.hasLogin && c.url.startsWith(HOME));
  expect(leaked).toEqual([]);
});

test('a request without an answer makes it look right away', async () => {
  network = { [AWAY]: 'pi' };
  logIn(HOME);
  await expect(request('getPlaylists')).rejects.toThrow();
  await checkServer(); // joins the check that's running already
  expect(state()).toEqual({ address: AWAY, online: true });
});

test('a login from before, with one address, still works', async () => {
  network = { [HOME]: 'pi' };
  logIn(HOME, { addresses: undefined });
  await checkServer();
  expect(state()).toEqual({ address: HOME, online: true });
  network = { [AWAY]: 'pi' };
  saveAddresses({ home: HOME, away: AWAY });
  await checkServer();
  expect(state()).toEqual({ address: AWAY, online: true });
});

test('addresses as people type them', () => {
  expect(cleanAddress(' 100.101.102.103 ')).toBe(AWAY);
  expect(cleanAddress('pi.tail1234.ts.net')).toBe(
    'http://pi.tail1234.ts.net:4533',
  );
  expect(cleanAddress('https://music.example.com/app/')).toBe(
    'https://music.example.com',
  );
  expect(cleanAddress('  ')).toBe('');
});

test('which addresses are safe to send the login to', () => {
  const safe = [HOME, AWAY, 'http://pi.x.ts.net:4533', 'https://a.com'];
  const unsafe = [
    'http://a.com:4533',
    'http://84.12.3.4:4533',
    'http://100.20.1.1',
  ];
  expect(safe.filter(isSafe)).toEqual(safe);
  expect(unsafe.filter(isSafe)).toEqual([]);
});
