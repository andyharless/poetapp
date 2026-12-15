import type { Attempt, LineStats, Poem } from './model';
import { stored } from './numbering';
import { lastPassDate, passStreak } from './session';

// Reshaping a poem's sections: moving a break, merging neighbors, splitting a section, or splitting an
// ungrouped poem into sections. Every one of these is a new list of section starts over the same text, so
// this one function does them all. Lines keep their history wherever they land. No DOM.

export interface History {
  poem: Poem;
  lineStats: LineStats[];
  attempts: Attempt[];
}

export interface Reshaped {
  sections: (History & { changed: boolean; renamed?: boolean })[]; // in order; unchanged sections are passed through as they were
  removed: string[]; // ids of poems that no longer exist (merged into a neighbor)
}

// The sections' starts in their combined text, from 0.
export function startsOf(sections: { lines: string[] }[]): number[] {
  const out: number[] = [];
  let n = 0;
  for (const p of sections) {
    out.push(n);
    n += p.lines.length;
  }
  return out;
}

// The record a poem keeps, worked out from its run-throughs (attempts without `lines`).
export function recordFrom(attempts: Attempt[]): Pick<Poem, 'lastTested' | 'lastFirstPassMisses' | 'lastPassed' | 'passStreak'> {
  // sort is stable, so attempts on the same day keep the order they were made in
  const whole = attempts.filter((a) => !a.lines).sort((a, b) => a.date.localeCompare(b.date));
  const last = whole.at(-1);
  return {
    lastTested: last?.date,
    lastFirstPassMisses: last?.firstPassMisses.length,
    lastPassed: lastPassDate(attempts),
    passStreak: passStreak(attempts),
  };
}

// `starts` are the new sections' first lines in the combined text, from 0, beginning with 0. A new section
// keeps the id (and date added and sources) of the old section it shares the most lines with, unless an
// earlier new section already took it; then it gets a new id. It keeps a name only from the old section
// that started on the same line.
// A past run-through still counts as a run-through of a new section only if it asked every line of it;
// otherwise it counts as practice of the lines it asked, like a missed-lines drill.
export function reshape(old: History[], starts: number[], newId: () => string): Reshaped {
  const oldStarts = startsOf(old.map((h) => h.poem));
  const total = old.reduce((n, h) => n + h.poem.lines.length, 0);
  const at = (g: number, ss: number[]) => {
    let s = 0;
    while (s + 1 < ss.length && ss[s + 1] <= g) s++;
    return s;
  };
  const ends = starts.map((_, k) => (k + 1 < starts.length ? starts[k + 1] : total));
  const used = new Set<string>();

  const sections = starts.map((first, k) => {
    const end = ends[k];
    const from = at(first, oldStarts);
    const same = oldStarts[from] === first && oldStarts[from] + old[from].poem.lines.length === end;
    if (same) {
      used.add(old[from].poem.id);
      return { ...old[from], changed: false };
    }
    // the old sections this one shares lines with, most lines first (earlier first on a tie)
    const overlaps = old
      .map((h, s) => ({ h, n: Math.max(0, Math.min(end, oldStarts[s] + h.poem.lines.length) - Math.max(first, oldStarts[s])) }))
      .filter((x) => x.n > 0)
      .sort((x, y) => y.n - x.n);
    const free = overlaps.find((x) => !used.has(x.h.poem.id));
    const source = (free ?? overlaps[0]).h.poem;
    const id = free ? source.id : newId();
    used.add(id);
    const local = (g: number) => g - first;
    const mine = (g: number) => g >= first && g < end;

    // the combined text's lines and breaks; a section's first line has no break before it
    // (a section that starts partway through a line keeps its first line's mark, so the group numbers it on)
    const lines: string[] = [];
    const breakBefore: boolean[] = [];
    const continues: boolean[] = [];
    for (let g = first; g < end; g++) {
      const s = at(g, oldStarts);
      lines.push(old[s].poem.lines[g - oldStarts[s]]);
      breakBefore.push(g === first ? false : old[s].poem.breakBefore[g - oldStarts[s]]);
      continues.push(!!old[s].poem.continues?.[g - oldStarts[s]]);
    }

    const lineStats: LineStats[] = [];
    const attempts: Attempt[] = [];
    for (const [s, h] of old.entries()) {
      const off = oldStarts[s];
      for (const st of h.lineStats) {
        const g = off + st.lineIndex;
        if (st.lineIndex < h.poem.lines.length && mine(g)) lineStats.push({ ...st, poemId: id, lineIndex: local(g) });
      }
      for (const a of h.attempts) {
        const asked = (a.lines ?? Array.from({ length: h.poem.lines.length }, (_, i) => i)).map((i) => off + i).filter(mine);
        if (asked.length === 0) continue;
        const misses = a.firstPassMisses.map((i) => off + i).filter(mine).map(local);
        const whole = !a.lines && asked.length === end - first;
        const next: Attempt = { poemId: id, date: a.date, firstPassMisses: misses, totalLines: end - first };
        if (!whole) next.lines = asked.map(local);
        attempts.push(next);
      }
    }

    // where the text came from stays; which lines of it this section was no longer holds
    const { section: _s, ...provenance } = source.provenance ?? { added: '', base: '', versions: [] };
    const poem: Poem = {
      ...source,
      id,
      lines,
      breakBefore,
      continues: stored(continues, lines.length),
      ...recordFrom(attempts),
      // a section keeps its name only while its first line stays the same
      sectionName: old.find((_, s) => oldStarts[s] === first)?.poem.sectionName,
      provenance: source.provenance ? provenance : undefined,
    };
    if (!poem.provenance) delete poem.provenance;
    if (!poem.continues) delete poem.continues;
    if (!poem.sectionName) delete poem.sectionName;
    for (const key of ['lastTested', 'lastFirstPassMisses', 'lastPassed', 'passStreak'] as const) {
      if (poem[key] === undefined) delete poem[key];
    }
    return { poem, lineStats, attempts, changed: true };
  });

  return { sections, removed: old.map((h) => h.poem.id).filter((id) => !used.has(id)) };
}

// "3 sections become 4", for the preview.
export function describe(oldCount: number, newCount: number): string {
  if (newCount === oldCount) return `Still ${newCount} section${newCount === 1 ? '' : 's'}.`;
  return `${oldCount} section${oldCount === 1 ? '' : 's'} become${oldCount === 1 ? 's' : ''} ${newCount}.`;
}
