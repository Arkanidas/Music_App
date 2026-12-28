// The Pi's addresses.

// Accepts what people type: "192.168.0.37", "192.168.0.37:4533",
// "http://192.168.0.37:4533/app/" → "http://192.168.0.37:4533".
export function cleanAddress(input: string): string {
  const text = input.trim().replace(/\/(app|rest)?\/?(#.*)?$/, '');
  if (!text || /^https?:\/\//i.test(text)) return text;
  // Without http:// it's a private address: add Navidrome's usual port too.
  return `http://${text}${/:\d+$/.test(text) ? '' : ':4533'}`;
}

// "http://192.168.0.37:4533" → "192.168.0.37", for showing in Settings.
export function hostOf(address: string): string {
  return address.replace(/^\w+:\/\//, '').replace(/[:/].*$/, '');
}

// Can others listen in on the way? Not with https, not at home, and not
// through Tailscale (100.64–100.127.x.x and *.ts.net), which encrypts
// everything itself. Plain http over the open internet isn't safe.
export function isSafe(address: string): boolean {
  if (/^https:/i.test(address)) return true;
  const host = hostOf(address).toLowerCase();
  if (/\.(local|ts\.net)$/.test(host) || !host.includes('.')) return true;
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(host)) return false;
  const [a, b] = host.split('.').map(Number);
  return (
    a === 10 ||
    a === 127 ||
    (a === 192 && b === 168) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}
