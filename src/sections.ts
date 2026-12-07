import type { Composed } from './compare';
import type { ParsedText } from './parse';

// Splitting a poem into sections, each added as its own poem titled with its line numbers. No DOM.

export interface Section {
  first: number; // line numbers in the whole poem, from 1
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

// Reads a list of start lines such as "1, 43, 88". Line 1 is always a start, whether listed or not.
export function parseStarts(input: string, lineCount: number): number[] | string {
  const parts = input.split(/[\s,;]+/).filter(Boolean);
  const starts = new Set([1]);
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isInteger(n) || n < 1) return `“${p}” isn’t a line number.`;
    if (n > lineCount) return `The text has only ${lineCount} lines.`;
    starts.add(n);
  }
  return [...starts].sort((a, b) => a - b);
}

export function split(text: ParsedText, starts: number[]): Section[] {
  return starts.map((first, i) => {
    const last = i + 1 < starts.length ? starts[i + 1] - 1 : text.lines.length;
    const breakBefore = text.breakBefore.slice(first - 1, last);
    breakBefore[0] = false;
    return { first, last, text: { lines: text.lines.slice(first - 1, last), breakBefore } };
  });
}

export function sectionTitle(title: string, first: number, last: number): string {
  return first === last ? `${title}, line ${first}` : `${title}, lines ${first}-${last}`;
}
