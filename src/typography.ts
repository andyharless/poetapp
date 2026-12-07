// Typographic variants that don't change a poem's words: curly and straight quotes, special spaces, and the
// like. Versions are made plain with this table before they are compared, so that editions differing only in
// typography match. Where there is a plain ASCII equivalent it wins, as the least common denominator.
// docs/versions-format.md lists the same table; keep them in step.
export const TYPOGRAPHY: readonly (readonly [string, string, string])[] = [
  // [characters, replacement, description]
  ['‘’‚‛ʼ′´`', "'", 'curly and other apostrophes and single quotes'],
  ['“”„‟″«»', '"', 'curly double quotes and guillemets'],
  ['            　', ' ', 'special spaces'],
  ['​‌‍⁠﻿­', '', 'invisible characters and soft hyphens'],
  ['…', '...', 'ellipsis character'],
  ['ﬀ', 'ff', 'ligature ff'],
  ['ﬁ', 'fi', 'ligature fi'],
  ['ﬂ', 'fl', 'ligature fl'],
];

const MAP = new Map<string, string>(TYPOGRAPHY.flatMap(([chars, to]) => [...chars].map((c) => [c, to] as const)));
const PATTERN = new RegExp(`[${[...MAP.keys()].join('')}]`, 'gu');

// The text with typographic variants replaced. Also composes accented letters into single characters (Unicode
// NFC), so "ë" typed as e plus a combining mark matches a precomposed "ë"; that change is invisible.
export function plainTypography(text: string): string {
  return text.normalize('NFC').replace(PATTERN, (c) => MAP.get(c)!);
}

// How many characters plainTypography would replace, by description, for reporting.
export function typographyCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of text.normalize('NFC').match(PATTERN) ?? []) {
    const what = TYPOGRAPHY.find(([chars]) => chars.includes(c))![2];
    counts.set(what, (counts.get(what) ?? 0) + 1);
  }
  return counts;
}
