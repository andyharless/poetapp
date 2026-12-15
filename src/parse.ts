export interface ParsedText {
  lines: string[];
  breakBefore: boolean[];
  continues?: boolean[]; // parallel to lines: the line is a later part of the line before (src/numbering.ts)
}

// Blank lines are stanza breaks: kept for display, never quizzed. A bar divides a long line into parts that
// are practiced one at a time but numbered as one line: "first half | second half".
export function parseText(text: string): ParsedText {
  const lines: string[] = [];
  const breakBefore: boolean[] = [];
  const continues: boolean[] = [];
  let pendingBreak = false;

  for (const raw of text.replace(/^﻿/, '').split(/\r\n|\r|\n/)) {
    const parts = raw
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) {
      if (raw.trim() === '') pendingBreak = lines.length > 0;
      continue;
    }
    for (const [k, line] of parts.entries()) {
      lines.push(line);
      breakBefore.push(k === 0 && pendingBreak);
      continues.push(k > 0);
    }
    pendingBreak = false;
  }
  return continues.some(Boolean) ? { lines, breakBefore, continues } : { lines, breakBefore };
}

// Inverse of parseText, for editing: one poem line per line, its parts joined by bars, a blank line before
// each stanza.
export function formatText({ lines, breakBefore, continues }: ParsedText): string {
  let out = '';
  for (const [i, line] of lines.entries()) {
    if (i > 0 && continues?.[i]) out += ` | ${line}`;
    else out += (i > 0 ? '\n' : '') + (breakBefore[i] ? `\n${line}` : line);
  }
  return out;
}

// The same text with each line's parts joined into one line again, bars and all: "first half | second half".
// Versions of a poem are compared line by line this way, so a line divided in one version and not in another
// still matches (src/versions.ts).
export function wholeLines({ lines, breakBefore, continues }: ParsedText): ParsedText {
  const out: ParsedText = { lines: [], breakBefore: [] };
  for (const [i, line] of lines.entries()) {
    if (i > 0 && continues?.[i]) out.lines[out.lines.length - 1] += ` | ${line}`;
    else {
      out.lines.push(line);
      out.breakBefore.push(breakBefore[i]);
    }
  }
  return out;
}
