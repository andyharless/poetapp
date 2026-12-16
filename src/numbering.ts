// A text's line numbers, taken from the poem rather than from the list of practice lines. A practice line
// marked as continuing the one before (the second half of a long line, entered as "first half | second half")
// shares that line's number, and the numbers can start at any line, for a passage such as lines 390-502.
// An epigraph before the poem starts below 1, such as at -3, and the count skips 0: -3, -2, -1, 1, 2. There is
// no line 0; think of it as the unseen mark where the poem itself begins. Every screen numbers lines with these
// functions. No DOM.

// Whether n can be a line number: any whole number but 0.
export function isLineNumber(n: number): boolean {
  return Number.isInteger(n) && n !== 0;
}

// The line `k` lines after line n (before it, for k below 0), skipping 0.
export function afterLines(n: number, k: number): number {
  const m = n + k;
  if (n < 0 && m >= 0) return m + 1;
  if (n > 0 && m <= 0) return m - 1;
  return m;
}

// How many lines after `first` line n comes: the k for which afterLines(first, k) is n.
export function linesAfter(first: number, n: number): number {
  const k = n - first;
  if (first < 0 && n > 0) return k - 1;
  if (first > 0 && n < 0) return k + 1;
  return k;
}

// A typed line number: "-3", or with a typographic minus or dash, "−3". Undefined if it isn't one.
export function readLineNumber(text: string): number | undefined {
  const t = text.trim().replace(/^[−–—]/, '-');
  if (!/^[-+]?\d+$/.test(t)) return undefined;
  const n = Number(t);
  return isLineNumber(n) ? n : undefined;
}

// "1-42"; with a number below 1, "to" keeps the minus signs apart: "-3 to -1"
export function rangeText(first: number, last: number): string {
  return first < 0 || last < 0 ? `${first} to ${last}` : `${first}-${last}`;
}

export interface Numbering {
  continues?: boolean[]; // parallel to the practice lines; absent means no line continues another
  firstLine?: number; // the number of the first line, 1 if absent
}

export interface LineLabel {
  n: number; // the poem line's number
  part: number; // 0 for a whole line or a first half, 1 for the second half, 2 for a third part…
  parts: number; // how many practice lines this poem line has
}

// The label of each of `count` practice lines. The first is always `firstLine`, whatever its mark says.
export function labels(count: number, { continues, firstLine = 1 }: Numbering = {}): LineLabel[] {
  const out: LineLabel[] = [];
  let n = firstLine || 1;
  let part = 0;
  for (let i = 0; i < count; i++) {
    if (i > 0) {
      if (continues?.[i]) part++;
      else {
        n = afterLines(n, 1);
        part = 0;
      }
    }
    out.push({ n, part, parts: 1 });
  }
  // fill in each poem line's number of parts
  for (let i = out.length - 1; i >= 0; i--) {
    const next = out[i + 1];
    out[i].parts = next && next.n === out[i].n ? next.parts : out[i].part + 1;
  }
  return out;
}

const letters = 'abcdefghijklmnopqrstuvwxyz';

// "23", or "23b" for a second half
export function labelText(l: LineLabel): string {
  return l.part === 0 ? String(l.n) : `${l.n}${letters[l.part] ?? `.${l.part + 1}`}`;
}

const partNames = ['first', 'second', 'third', 'fourth', 'fifth'];

// "Line 23", or "Line 23, second half" when the line is in parts
export function lineName(l: LineLabel): string {
  if (l.parts === 1) return `Line ${l.n}`;
  const which = l.parts === 2 ? `${partNames[l.part]} half` : `part ${l.part + 1} of ${l.parts}`;
  return `Line ${l.n}, ${which}`;
}

// How many lines of the poem `count` practice lines make
export function poemLineCount(count: number, continues?: boolean[]): number {
  let n = 0;
  for (let i = 0; i < count; i++) if (i === 0 || !continues?.[i]) n++;
  return n;
}

// Whether any practice line continues another
export function hasParts(continues?: boolean[]): boolean {
  return !!continues?.some((c, i) => c && i > 0);
}

// A continues array as stored: absent when no line continues another, so poems without halves stay as they were.
export function stored(continues: boolean[] | undefined, count: number): boolean[] | undefined {
  if (!continues || !continues.some(Boolean)) return undefined;
  return Array.from({ length: count }, (_, i) => !!continues[i]);
}

// "50 lines", or "50 lines, 100 to practice" when lines are in parts
export function linesText(poemLines: number, practiceLines: number): string {
  const n = `${poemLines} line${poemLines === 1 ? '' : 's'}`;
  return practiceLines === poemLines ? n : `${n}, ${practiceLines} to practice`;
}

// Marks for a text whose long lines were divided by hand, one half per practice line: each whole line is
// paired with the whole line after it as its second half. Pairs never cross a stanza break or `stops` (the
// first lines of sections, from 0), and lines already in parts stay as they are. `left` is the lines left
// whole because their stanza or section has an odd number of them; `endsUnpaired` the sections, by index,
// whose last line is one of those.
export function pairHalves(
  text: { lines: string[]; breakBefore: boolean[]; continues?: boolean[] },
  stops: number[] = [0],
): { continues: boolean[]; pairs: number; left: number[]; endsUnpaired: number[] } {
  const count = text.lines.length;
  const continues = Array.from({ length: count }, (_, i) => !!text.continues?.[i]);
  const stop = new Set(stops);
  const whole = (i: number) => i < count && !continues[i] && !continues[i + 1];
  const startsBlock = (i: number) => stop.has(i) || text.breakBefore[i];
  let pairs = 0;
  const left: number[] = [];
  for (let i = 0; i < count; ) {
    if (!whole(i)) {
      i++;
      continue;
    }
    if (i + 1 < count && whole(i + 1) && !startsBlock(i + 1)) {
      continues[i + 1] = true;
      pairs++;
      i += 2;
    } else {
      left.push(i);
      i++;
    }
  }
  const ends = stops.map((_, k) => (k + 1 < stops.length ? stops[k + 1] : count) - 1);
  const endsUnpaired = ends.flatMap((e, k) => (k + 1 < stops.length && left.includes(e) ? [k] : []));
  return { continues, pairs, left, endsUnpaired };
}
