// Turns lyrics with times into what the karaoke panel draws. No screen code
// in here, so it can be tested (see __tests__/lyrics.test.ts).

// One sung line. All times are in seconds from the start of the song.
export type LyricLine = {
  text: string;
  start: number;
  end: number;
  // When each word starts, if known. `at` is the word's place in `text`.
  words?: { at: number; start: number }[];
};

// One row on the screen: a line, or part of a line that's too long.
export type LyricRow = {
  text: string;
  width: number;
  start: number;
  end: number;
  // How far the white is at which moment: at times[i] it has reached xs[i].
  times: number[];
  xs: number[];
};

// ─── Reading lyrics ─────────────────────────────────────────────────────────

// The usual form, with a time per line: "[01:23.45] some words". An empty line
// means the singing pauses there.
export function parseLrc(lrc: string): LyricLine[] {
  const stamps = lrc.split(/\r?\n/).flatMap(row => {
    const text = row
      .replace(/\[[^\]]*\]/g, '')
      .replace(/<[\d:.]+>/g, '') // times per word, which are rarely right
      .trim();
    // A line that's sung more than once can have several times.
    return [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)].map(m => ({
      start: Number(m[1]) * 60 + Number(m[2]),
      text: /^[♪♫\s]*$/.test(text) ? '' : text,
    }));
  });
  return withEnds(stamps);
}

// Lines that only have a start. A line lasts until the next one, but not
// through a guitar solo: never much longer than this singer needs for a line
// of that length.
export function withEnds(stamps: { start: number; text: string }[]) {
  const sorted = [...stamps].sort((a, b) => a.start - b.start);
  const lasts = (i: number) =>
    (sorted[i + 1]?.start ?? Infinity) - sorted[i].start;
  const paces = sorted
    .map((line, i) => (line.text ? lasts(i) / size(line.text) : Infinity))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const pace = paces[Math.floor(paces.length / 2)] ?? 0.1; // the middle one
  return sorted.flatMap(({ text, start }, i): LyricLine[] => {
    if (!text) return [];
    const longest = 1.4 * pace * size(text) + 0.4;
    return [{ text, start, end: start + Math.min(lasts(i), longest) }];
  });
}

// LRCLIB's own form, which has a time for every word. It's a simple text file:
//   - text: some words
//     start_ms: 33370
//     end_ms: 34667
//     words:
//     - text: 'some '
//       start_ms: 33370
export function parseWordFile(file: string): LyricLine[] {
  type Item = { text: string; start?: number; end?: number };
  const lines: (Item & { words: Item[] })[] = [];
  let item: Item | null = null;
  let lineIndent = -1;
  let inWords = false;
  let started = false;
  for (const row of file.split(/\r?\n/)) {
    if (/^lines:/.test(row)) started = true;
    else if (/^\S/.test(row) && !row.startsWith('-')) started = false;
    if (!started) continue;
    const found = row.match(/^(\s*)(- )?(\w+):\s*(.*)$/);
    if (!found) continue;
    const [, indent, isNew, key, value] = found;
    if (isNew) {
      if (lineIndent < 0) lineIndent = indent.length;
      item = { text: '' };
      const line = lines[lines.length - 1];
      // The list of words can have the same indent as a line's own fields.
      if (inWords && indent.length > lineIndent && line) line.words.push(item);
      else {
        inWords = false;
        lines.push(Object.assign(item, { words: [] }));
      }
    }
    if (key === 'words') inWords = true;
    else if (!item) continue;
    else if (key === 'text') item.text = unquote(value);
    else if (key === 'start_ms') item.start = Number(value) / 1000;
    else if (key === 'end_ms') item.end = Number(value) / 1000;
  }

  return lines
    .flatMap((line): LyricLine[] => {
      let text = '';
      const words: { at: number; start: number }[] = [];
      for (const word of line.words) {
        if (word.start !== undefined && word.text.trim()) {
          words.push({ at: text.length, start: word.start });
        }
        text += word.text;
      }
      if (words.length === 0) return [];
      const last = words[words.length - 1].start;
      const end = Math.max(line.end ?? 0, last + 0.2);
      return [{ text: text.trimEnd(), start: words[0].start, end, words }];
    })
    .sort((a, b) => a.start - b.start);
}

function unquote(value: string): string {
  if (/^'.*'$/.test(value)) return value.slice(1, -1).replace(/''/g, "'");
  if (/^".*"$/.test(value)) {
    try {
      return JSON.parse(value);
    } catch {
      return value.slice(1, -1);
    }
  }
  return value;
}

// ─── From lines to rows ─────────────────────────────────────────────────────

// About how wide a text is, in letters: an "i" is narrow and an "m" is wide.
function size(text: string): number {
  let total = 0;
  for (const letter of text) {
    if (/[iljtfr .,'!:;|()]/.test(letter)) total += 0.55;
    else if (/[mwMW]/.test(letter)) total += 1.5;
    else if (/[A-Z]/.test(letter)) total += 1.2;
    else total += 1;
  }
  return total;
}

// `measured` is how the phone broke the lines into rows that fit the screen.
export function makeRows(
  lines: LyricLine[],
  measured: { text: string; width: number }[],
): LyricRow[] {
  const rows: LyricRow[] = [];
  let next = 0; // the next measured row
  for (const line of lines) {
    let from = 0;
    while (next < measured.length && from < line.text.length) {
      const text = measured[next].text.trim();
      const at = line.text.indexOf(text, from);
      if (!text) {
        next++;
        continue;
      }
      if (at < 0) break; // it belongs to the next line
      rows.push(makeRow(line, at, at + text.length, measured[next].width));
      from = at + text.length;
      next++;
      if (!line.text.slice(from).trim()) break;
    }
  }
  return rows;
}

function makeRow(
  line: LyricLine,
  from: number,
  to: number,
  width: number,
): LyricRow {
  const sizeTo = (place: number) => size(line.text.slice(0, place));
  // The moments we know in this line: each word's start, and the line's end.
  const known = [
    ...(line.words ?? [{ at: 0, start: line.start }]).map(word => ({
      size: sizeTo(word.at),
      time: word.start,
    })),
    { size: sizeTo(line.text.length), time: line.end },
  ];
  // Evenly in between.
  const timeAt = (wanted: number) => {
    const i = known.findIndex(point => point.size >= wanted);
    if (i <= 0) return known[i < 0 ? known.length - 1 : 0].time;
    const [a, b] = [known[i - 1], known[i]];
    const part = (wanted - a.size) / (b.size - a.size || 1);
    return a.time + part * (b.time - a.time);
  };
  const left = sizeTo(from);
  const right = sizeTo(to);
  const points = [
    { size: left, time: timeAt(left) },
    ...known.filter(point => point.size > left && point.size < right),
    { size: right, time: timeAt(right) },
  ];
  const times: number[] = [];
  for (const { time } of points) {
    // Time only goes forward, also when a file has a mistake in it.
    times.push(Math.max(time, (times[times.length - 1] ?? -1) + 0.01));
  }
  return {
    text: line.text.slice(from, to),
    width,
    start: times[0],
    end: times[times.length - 1],
    times,
    xs: points.map(p => ((p.size - left) / (right - left || 1)) * width),
  };
}

// ─── Scrolling ──────────────────────────────────────────────────────────────

export const VISIBLE_ROWS = 4;
const SCROLL_SECONDS = 0.45;

// When the rows move up by one place: steps[0] is the first time, and so on.
// The row that's being sung stays the second from the top, so you see one sung
// row and two that are coming.
export function scrollSteps(rows: LyricRow[]): { from: number; to: number }[] {
  const steps: { from: number; to: number }[] = [];
  for (let step = 0; step < rows.length - VISIBLE_ROWS; step++) {
    const sung = rows[step + 2].start;
    // Just before the row starts, but not during the step before.
    const from = Math.max(
      sung - SCROLL_SECONDS,
      (steps[step - 1]?.to ?? 0) + 0.01,
    );
    steps.push({ from, to: Math.max(from + 0.1, sung) });
  }
  return steps;
}
