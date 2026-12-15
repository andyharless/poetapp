import type { ParsedText } from './parse';
import { withoutBars, type Hunk, type VersionFlag } from './versions.ts';

// Comparing versions of a poem and building the chosen text (the versions screen). No DOM.

// A variant the owner accepted: the hunk's lines from `text` replace the base's.
export interface Accepted {
  version: string;
  hunk: Hunk;
  text: ParsedText;
}

// Whether two hunks touch the same place in the base, so only one of them can be accepted. An insertion
// counts as occupying the position it is inserted at.
export function conflicts(a: Hunk, b: Hunk): boolean {
  const end = (h: Hunk) => Math.max(h.baseEnd, h.baseStart + 1);
  return a.baseStart < end(b) && b.baseStart < end(a);
}

export interface Composed extends ParsedText {
  fromBase: (number | undefined)[]; // for each base line, its index in the result; undefined if replaced
}

// The base with the accepted variants put in. Accepted hunks must not conflict; any that do are skipped.
export function compose(base: ParsedText, accepted: Accepted[]): Composed {
  const out: Composed = { lines: [], breakBefore: [], fromBase: new Array(base.lines.length).fill(undefined) };
  const continues: boolean[] = [];
  const sorted = [...accepted].sort((x, y) => x.hunk.baseStart - y.hunk.baseStart);
  let i = 0;
  const keep = (end: number) => {
    for (; i < end; i++) {
      out.fromBase[i] = out.lines.length;
      out.lines.push(base.lines[i]);
      out.breakBefore.push(base.breakBefore[i]);
      continues.push(!!base.continues?.[i]);
    }
  };
  for (const { hunk, text } of sorted) {
    if (hunk.baseStart < i) continue;
    keep(hunk.baseStart);
    for (let j = hunk.otherStart; j < hunk.otherEnd; j++) {
      out.lines.push(text.lines[j]);
      out.breakBefore.push(text.breakBefore[j]);
      continues.push(!!text.continues?.[j]);
    }
    i = hunk.baseEnd;
  }
  keep(base.lines.length);
  if (out.breakBefore.length) out.breakBefore[0] = false;
  if (continues.length) continues[0] = false;
  if (continues.some(Boolean)) out.continues = continues;
  return out;
}

// Puts a flag's suggested words in place of its quote, in a line of the composed text. A quote that only
// matches with the line's bars taken out replaces words across a bar, so that line loses its bars.
export function applySuggestion(text: Composed, flag: VersionFlag): void {
  const k = text.fromBase[flag.line - 1];
  if (k === undefined || flag.suggest === undefined) return;
  const line = text.lines[k].includes(flag.quote) ? text.lines[k] : withoutBars(text.lines[k]);
  text.lines[k] = line.replace(flag.quote, flag.suggest).trim();
}

// The flags that concern a hunk: those on the other version's lines in it, or on the base's lines in it.
// Where one version lacks the lines, a flag on the line just before or after the gap also counts.
export function flagsForHunk(h: Hunk, flags: VersionFlag[], base: string, other: string): VersionFlag[] {
  const inRange = (line: number, start: number, end: number) =>
    start < end ? line >= start && line < end : line >= start - 1 && line <= start;
  return flags.filter(
    (f) =>
      (f.version === other && inRange(f.line - 1, h.otherStart, h.otherEnd)) ||
      (f.version === base && inRange(f.line - 1, h.baseStart, h.baseEnd)),
  );
}

export interface Piece {
  text: string;
  changed: boolean;
}

// A bar with the spaces around it is one token, compared as a plain space: where a line is divided is not a
// difference in its words.
const TOKEN = /\s*\|\s*|\s+|[\p{L}\p{N}\p{M}'’]+|[^\s\p{L}\p{N}\p{M}]/gu;
const word = (t: string) => (/^\s+$/.test(t) || t.includes('|') ? ' ' : t);

// Word-by-word comparison of two lines: each split into runs of text marked changed or not.
export function wordDiff(a: string, b: string): [Piece[], Piece[]] {
  const x = a.match(TOKEN) ?? [];
  const y = b.match(TOKEN) ?? [];
  const wx = x.map(word);
  const wy = y.map(word);
  const lcs = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      lcs[i][j] = wx[i] === wy[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const sameX = new Array<boolean>(x.length).fill(false);
  const sameY = new Array<boolean>(y.length).fill(false);
  for (let i = 0, j = 0; i < x.length && j < y.length; ) {
    if (wx[i] === wy[j]) {
      sameX[i++] = true;
      sameY[j++] = true;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) i++;
    else j++;
  }
  return [pieces(x, sameX), pieces(y, sameY)];
}

// Joins tokens into runs. Spaces between two changed words count as changed, so a changed phrase is one run.
function pieces(tokens: string[], same: boolean[]): Piece[] {
  const out: Piece[] = [];
  tokens.forEach((t, i) => {
    let changed = !same[i];
    if (!changed && word(t) === ' ' && i > 0 && i < tokens.length - 1 && !same[i - 1] && !same[i + 1]) changed = true;
    const last = out[out.length - 1];
    if (last && last.changed === changed) last.text += t;
    else out.push({ text: t, changed });
  });
  return out;
}
