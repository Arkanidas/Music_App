// Small colour helpers. Colours are built from HSL, which is how people
// think about colour:
//   hue        – which colour, as an angle on the colour wheel (0 = red,
//                120 = green, 240 = blue, 270 = violet…)
//   saturation – how strong it is, 0–100 (0 = grey, 100 = vivid)
//   lightness  – how light it is, 0–100 (0 = black, 50 = pure, 100 = white)
// Screens need hex codes like "#7A25D0", so hslToHex converts.

export function hslToHex(hue: number, saturation: number, lightness: number) {
  const s = saturation / 100;
  const l = lightness / 100;
  // The standard HSL → RGB formula: work out each channel (n = 0 red,
  // 8 green, 4 blue) from where the hue falls on the wheel.
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

// Makes a colour a bit lighter (amount > 0) or darker (amount < 0) by
// mixing it with white or black. Used for the cover's soft gradient.
export function shiftHex(hex: string, amount: number) {
  const mix = amount > 0 ? 255 : 0;
  const t = Math.abs(amount);
  const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return `#${channels
    .map(c =>
      Math.round(c + (mix - c) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`.toUpperCase();
}

// Adds see-through-ness to a colour: withAlpha("#7A25D0", 0.5) →
// "#7A25D080". The last two hex digits are the opacity (00 = invisible,
// FF = solid), which React Native understands.
export function withAlpha(hex: string, opacity: number) {
  const alpha = Math.round(Math.max(0, Math.min(1, opacity)) * 255);
  return `${hex.slice(0, 7)}${alpha
    .toString(16)
    .padStart(2, '0')}`.toUpperCase();
}

// Darkens a colour if it's too bright to put white text or icons on. How bright
// a colour looks depends mostly on its green, and hardly on its blue.
const MAX_BRIGHTNESS = 0.45; // 0 = black, 1 = white
export function behindWhite(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const brightness = 0.21 * r + 0.72 * g + 0.07 * b;
  return brightness > MAX_BRIGHTNESS
    ? shiftHex(hex, MAX_BRIGHTNESS / brightness - 1)
    : hex;
}
