import type { Group, Poem } from './model';
import { sectionTitle } from './sections';

// A long poem kept as sections: each section is its own poem, tied to the others by a group that gives
// their order. Line numbers and section titles are worked out from that order. No DOM.

// The group's sections in order. A poem whose group is missing (say, from a partial import) isn't in any.
export function sectionsOf(groupId: string, poems: Poem[]): Poem[] {
  return poems.filter((p) => p.groupId === groupId).sort((a, b) => (a.groupOrder ?? 0) - (b.groupOrder ?? 0));
}

// Each section's lines in the whole poem, from 1: a section starts one line after the previous one ends.
export function lineRanges(sections: Poem[]): { first: number; last: number }[] {
  let next = 1;
  return sections.map((p) => {
    const first = next;
    next += p.lines.length;
    return { first, last: next - 1 };
  });
}

// The sections renumbered 1, 2, 3 and titled with their line numbers, as they should be saved. Only the
// ones that change are returned.
export function renumbered(group: Group, sections: Poem[]): Poem[] {
  const ranges = lineRanges(sections);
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
// one, and line numbers that run on from 1 with no gaps.
export interface GroupOffer {
  key: string; // to remember a "Not now"
  title: string;
  author: string;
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
    if (items[0].first !== 1 || items.some((x, i) => i > 0 && x.first !== items[i - 1].last + 1)) continue;
    offers.push({ key, title: set.title, author: set.author, sections: items.map((x) => x.p) });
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

// "2 of 3 sections passed"
export function groupStatus(sections: Poem[]): string {
  const tested = sections.filter((p) => p.lastTested).length;
  if (tested === 0) return 'Never tested';
  const passed = sections.filter((p) => p.lastPassed).length;
  return `${passed} of ${sections.length} section${sections.length === 1 ? '' : 's'} passed`;
}
