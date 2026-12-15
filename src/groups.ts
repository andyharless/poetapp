import type { Group, Poem } from './model';
import { labels, type LineLabel } from './numbering';
import { sectionTitle } from './sections';
import { allLines, createSession, type Session } from './session';

// A long poem kept as sections: each section is its own poem, tied to the others by a group that gives
// their order. Line numbers and section titles are worked out from that order. No DOM.

// The group's sections in order. A poem whose group is missing (say, from a partial import) isn't in any.
export function sectionsOf(groupId: string, poems: Poem[]): Poem[] {
  return poems.filter((p) => p.groupId === groupId).sort((a, b) => (a.groupOrder ?? 0) - (b.groupOrder ?? 0));
}

// Where an ungrouped poem's numbers start: as you set it, or where a section added from a versions file
// came from, or 1.
export function firstLineOf(poem: Poem): number {
  return poem.firstLine ?? poem.provenance?.section?.first ?? 1;
}

// The label of each practice line of an ungrouped poem (src/numbering.ts).
export function poemLabels(poem: Poem): LineLabel[] {
  return labels(poem.lines.length, { continues: poem.continues, firstLine: firstLineOf(poem) });
}

// The label of each practice line of a group's sections, numbered on through the whole poem from the
// group's first line, one array per section.
export function sectionLabels(sections: Poem[], firstLine = 1): LineLabel[][] {
  const text = combine(sections);
  const all = labels(text.lines.length, { continues: text.continues, firstLine });
  return sections.map((p, i) => all.slice(text.starts[i], text.starts[i] + p.lines.length));
}

// Each section's poem lines in the whole poem: a section starts on the line after the previous one ends,
// or on the same line if it starts partway through one.
export function lineRanges(sections: Poem[], firstLine = 1): { first: number; last: number }[] {
  let next = firstLine;
  return sectionLabels(sections, firstLine).map((ls) => {
    if (ls.length === 0) return { first: next, last: next - 1 };
    next = ls.at(-1)!.n + 1;
    return { first: ls[0].n, last: ls.at(-1)!.n };
  });
}

// The sections renumbered 1, 2, 3 and titled with their line numbers, as they should be saved. Only the
// ones that change are returned.
export function renumbered(group: Group, sections: Poem[]): Poem[] {
  const ranges = lineRanges(sections, group.firstLine);
  return sections.flatMap((p, i) => {
    const next: Poem = {
      ...p,
      groupId: group.id,
      groupOrder: i + 1,
      title: sectionTitle(group.title, ranges[i].first, ranges[i].last),
      author: group.author,
      folderId: group.folderId,
    };
    const same =
      p.groupId === next.groupId &&
      p.groupOrder === next.groupOrder &&
      p.title === next.title &&
      p.author === next.author &&
      p.folderId === next.folderId;
    return same ? [] : [next];
  });
}

// The base title and line numbers of a section title like "Inferno II, lines 1-42" or "…, line 142".
export function parseSectionTitle(title: string): { base: string; first: number; last: number } | undefined {
  const m = /^(.*\S),\s+lines?\s+(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(title.trim());
  if (!m) return undefined;
  const first = Number(m[2]);
  const last = m[3] ? Number(m[3]) : first;
  return last >= first ? { base: m[1], first, last } : undefined;
}

// A set of separate poems that look like the sections of one poem, as 0.12.0 added them: titles like
// "Inferno II, lines a-b" with the same base and author, the same versions file and date when they came from
// one, and line numbers that run on with no gaps, from 1 or from any line for a passage.
export interface GroupOffer {
  key: string; // to remember a "Not now"
  title: string;
  author: string;
  firstLine: number; // the first section's first line
  sections: Poem[]; // in order
}

export function groupOffers(poems: Poem[], groupIds: Set<string>): GroupOffer[] {
  const sets = new Map<string, { title: string; author: string; items: { p: Poem; first: number; last: number }[] }>();
  for (const p of poems) {
    if (p.groupId && groupIds.has(p.groupId)) continue;
    const t = parseSectionTitle(p.title);
    if (!t) continue;
    const from = p.provenance ? `${p.provenance.file ?? ''}|${p.provenance.added}` : '';
    const key = [t.base.toLowerCase(), p.author.trim().toLowerCase(), from].join('|');
    const set = sets.get(key) ?? { title: t.base, author: p.author.trim(), items: [] };
    set.items.push({ p, first: t.first, last: t.last });
    sets.set(key, set);
  }
  const offers: GroupOffer[] = [];
  for (const [key, set] of sets) {
    if (set.items.length < 2) continue;
    const items = [...set.items].sort((a, b) => a.first - b.first);
    if (items.some((x, i) => i > 0 && x.first !== items[i - 1].last + 1)) continue;
    offers.push({ key, title: set.title, author: set.author, firstLine: items[0].first, sections: items.map((x) => x.p) });
  }
  return offers.sort((a, b) => a.title.localeCompare(b.title));
}

// The section to practice next: the first one not yet passed, otherwise the one passed longest ago.
export function nextSection(sections: Poem[]): { poem: Poem; why: 'unpassed' | 'oldest' } | undefined {
  const unpassed = sections.find((p) => !p.lastPassed);
  if (unpassed) return { poem: unpassed, why: 'unpassed' };
  let oldest: Poem | undefined;
  for (const p of sections) if (!oldest || p.lastPassed! < oldest.lastPassed!) oldest = p;
  return oldest && { poem: oldest, why: 'oldest' };
}

// For sorting the list by least recently tested or passed: a group goes by its most neglected section, so a
// section never tested (or passed) puts the whole poem first.
export function oldestDate(sections: Poem[], field: 'lastTested' | 'lastPassed'): string {
  let oldest: string | undefined;
  for (const p of sections) {
    const d = p[field] ?? '';
    if (oldest === undefined || d < oldest) oldest = d;
  }
  return oldest ?? '';
}

// "2 of 3 sections passed", or once every section has passed, the whole poem's own record
export function groupStatus(group: Group, sections: Poem[]): string {
  const tested = sections.filter((p) => p.lastTested).length;
  if (tested === 0 && !group.lastTested) return 'Never tested';
  const passed = sections.filter((p) => p.lastPassed).length;
  if (passed < sections.length) return `${passed} of ${sections.length} section${sections.length === 1 ? '' : 's'} passed`;
  if (group.passStreak) return `whole poem passed, ${group.passStreak} in a row`;
  return group.lastPassed ? `whole poem last passed ${group.lastPassed}` : 'every section passed';
}

// The sections that have never passed, for the note beside whole-poem practice.
export function unpassed(sections: Poem[]): Poem[] {
  return sections.filter((p) => !p.lastPassed);
}

// The group's own record after a whole-poem run-through with `misses` first-pass misses.
export function recordRun(group: Group, misses: number, date: string): Group {
  return {
    ...group,
    lastTested: date,
    lastFirstPassMisses: misses,
    lastPassed: misses === 0 ? date : group.lastPassed,
    passStreak: misses === 0 ? (group.passStreak ?? 0) + 1 : 0,
  };
}

// How many lines of the previous section cue the start of a section, in place of the title.
export const BREAK_CUE_LINES = 2;

// The sections as one text, with where each section starts in it (indices from 0).
export interface Combined {
  lines: string[];
  breakBefore: boolean[];
  continues: boolean[];
  starts: number[];
}

export function combine(sections: Poem[]): Combined {
  const out: Combined = { lines: [], breakBefore: [], continues: [], starts: [] };
  for (const p of sections) {
    out.starts.push(out.lines.length);
    out.lines.push(...p.lines);
    out.breakBefore.push(...p.breakBefore);
    out.continues.push(...p.lines.map((_, i) => !!p.continues?.[i]));
  }
  return out;
}

// Which section a line of the combined text is in, and its index there.
export function locate(starts: number[], line: number): { section: number; line: number } {
  let s = 0;
  while (s + 1 < starts.length && starts[s + 1] <= line) s++;
  return { section: s, line: line - starts[s] };
}

// The lines a transitions drill asks, in the combined text: the first line or two of every section after the
// first, each cued by the end of the section before it.
export function transitionLines(sections: Poem[]): number[] {
  const { starts } = combine(sections);
  return sections.flatMap((p, i) => (i === 0 ? [] : [starts[i], ...(p.lines.length > 1 ? [starts[i] + 1] : [])]));
}

// The lines of a combined-text session that fall in each section, as indices into that section.
export function perSection(starts: number[], lines: number[]): number[][] {
  const out = starts.map((): number[] => []);
  for (const g of lines) {
    const at = locate(starts, g);
    out[at.section].push(at.line);
  }
  return out;
}

// The sections a whole-poem run has finished so far, by index: those whose every line has had its first try.
// `tried` is how many lines of the combined text have had theirs, since a run asks them in order.
export function finishedSections(sections: Poem[], starts: number[], tried: number): number[] {
  return sections.flatMap((p, i) => (starts[i] + p.lines.length <= tried ? [i] : []));
}

// A whole-poem run-through, as a finished run-through of each section: every line of it asked, and the
// first-pass misses that fell in it.
export function sectionRuns(sections: Poem[], starts: number[], firstPassMisses: number[]): Session[] {
  const misses = perSection(starts, firstPassMisses);
  return sections.map((p, i) => ({ ...createSession(allLines(p.lines.length)), phase: 'done', firstPassMisses: misses[i] }));
}
