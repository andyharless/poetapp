import type { Composed } from './compare';
import { labels, rangeText, readLineNumber, stored, type LineLabel } from './numbering';
import type { ParsedText } from './parse';

// Splitting a poem into sections, each added as its own poem titled with its line numbers. No DOM.

export interface Section {
  first: number; // line numbers in the whole poem (src/numbering.ts)
  last: number;
  text: ParsedText;
}

// Where the file's sections start in the chosen text. Sections count the base version's lines; readings
// taken from other versions can add or remove lines, so each start is moved to match. A start on a line that
// was replaced moves to where the replacement begins.
export function mapStarts(starts: number[], composed: Composed): number[] {
  const out = starts.map((s) => {
    let j = s - 2;
    const k = composed.fromBase[s - 1];
    if (k !== undefined) return k + 1;
    while (j >= 0 && composed.fromBase[j] === undefined) j--;
    return j >= 0 ? composed.fromBase[j]! + 2 : 1;
  });
  return [...new Set(out)].filter((n) => n <= composed.lines.length).sort((a, b) => a - b);
}

// Reads a list of start lines such as "1, 43, 88", in the poem's own numbers, and returns where each starts
// in the practice lines, from 1. A section always starts on a whole line: a start on a line in parts starts
// with its first part. The first line is always a start, whether listed or not. `text` is the practice
// lines' labels (src/numbering.ts), or for a text whose lines are all whole and numbered from 1, its length.
export function parseStarts(input: string, text: number | LineLabel[]): number[] | string {
  const ls = typeof text === 'number' ? labels(text) : text;
  const first = ls[0]?.n ?? 1;
  const last = ls.at(-1)?.n ?? 0;
  const index = new Map<number, number>();
  ls.forEach((l, i) => index.has(l.n) || index.set(l.n, i + 1));
  const parts = input.split(/[\s,;]+/).filter(Boolean);
  const starts = new Set([1]);
  for (const p of parts) {
    const n = readLineNumber(p);
    if (n === undefined) return p.trim() === '0' ? 'There’s no line 0: line -1 comes just before line 1.' : `“${p}” isn’t a line number.`;
    if (n < first || n > last) return first === 1 ? `The text has only ${last} lines.` : `The text has lines ${rangeText(first, last)}.`;
    starts.add(index.get(n)!);
  }
  return [...starts].sort((a, b) => a - b);
}

// The text cut at `starts` (practice lines, from 1, as parseStarts gives them). Each section's first and
// last are poem lines, numbered from `firstLine`.
export function split(text: ParsedText, starts: number[], firstLine = 1): Section[] {
  const ls = labels(text.lines.length, { continues: text.continues, firstLine });
  return starts.map((from, i) => {
    const to = i + 1 < starts.length ? starts[i + 1] - 1 : text.lines.length;
    const breakBefore = text.breakBefore.slice(from - 1, to);
    breakBefore[0] = false;
    const continues = stored(text.continues?.slice(from - 1, to).map((c, k) => k > 0 && c), to - from + 1);
    return {
      first: ls[from - 1].n,
      last: ls[to - 1].n,
      text: { lines: text.lines.slice(from - 1, to), breakBefore, ...(continues && { continues }) },
    };
  });
}

export function sectionTitle(title: string, first: number, last: number): string {
  return first === last ? `${title}, line ${first}` : `${title}, lines ${rangeText(first, last)}`;
}
