// 214 → "3:34". padStart adds a leading zero to single-digit seconds.
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

// 1390 → "23 min", 4000 → "1 h 7 min"
export function formatTotalTime(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
}

// Cuts a text that's longer than `max` characters. The dots count as one of
// them: shorten('Bohemian Rhapsody', 10) → "Bohemian…"
export function shorten(text: string, max: number): string {
  const letters = Array.from(text); // so an emoji is never cut in half
  if (letters.length <= max) return text;
  return `${letters
    .slice(0, max - 1)
    .join('')
    .trimEnd()}…`;
}
