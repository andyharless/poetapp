import type { PoemVersion, VersionFlag } from './versions';

export interface Poem {
  id: string;
  title: string;
  author: string;
  lines: string[];
  breakBefore: boolean[]; // parallel to lines: blank line(s) preceded this line
  // parallel to lines: the line is a later part of the line before, such as the second half of a long line,
  // and shares its number (src/numbering.ts). Absent when no line is.
  continues?: boolean[];
  firstLine?: number; // the number of the first line, if not 1; ignored while the poem is in a group
  createdAt: string; // yyyy-mm-dd
  lastTested?: string; // yyyy-mm-dd
  lastFirstPassMisses?: number;
  lastPassed?: string; // yyyy-mm-dd: last whole-poem run-through with zero first-pass misses
  folderId?: string; // undefined (or a deleted folder's id): unfiled
  passStreak?: number; // whole-poem run-throughs in a row, up to the latest, with zero first-pass misses
  provenance?: Provenance; // where the text came from, if it was added from a versions file
  groupId?: string; // the group this poem is a section of, if any (src/groups.ts)
  groupOrder?: number; // its place in the group: 1, 2, 3
  sectionName?: string; // a section's own name, such as "I-III" or "Epigraph"; its title is then "Group title, name"
}

// A long poem kept as sections. Each section is a poem with this group's id; the group gives their order, and
// their titles, author and folder follow the group's.
export interface Group {
  id: string;
  title: string; // the whole poem's, such as "Inferno II"
  author: string;
  folderId?: string;
  firstLine?: number; // the number of the first section's first line, if not 1
  createdAt: string; // yyyy-mm-dd
  provenance?: Provenance; // of the whole text, if it came from a versions file (without `section`)
  // The whole-poem record, from whole-poem run-throughs only (each also counts as a run-through of every section)
  lastTested?: string; // yyyy-mm-dd
  lastFirstPassMisses?: number; // across all sections
  lastPassed?: string; // yyyy-mm-dd: last whole-poem run-through with zero first-pass misses
  passStreak?: number; // whole-poem run-throughs in a row, up to the latest, with zero first-pass misses
}

// Saved with a poem added from a versions file (docs/versions-format.md): the sources of all the versions
// and the AI's guidance, but not the other versions' texts.
export interface Provenance {
  added: string; // yyyy-mm-dd
  file?: string; // the versions file's name
  base: string; // id of the version the text was built from
  accepted?: { version: string; line: number }[]; // variants taken from other versions, at this line of the base (from 1)
  corrected?: number[]; // indexes into flags whose suggested words were put in
  edited?: boolean; // the text was edited by hand, before it was added or since
  section?: { first: number; last: number }; // the poem is these lines of the chosen text, split into sections (poem lines)
  recommendation?: { base: string; summary: string; detail?: string };
  versions: Omit<PoemVersion, 'text'>[];
  flags?: VersionFlag[];
}

export interface LineStats {
  poemId: string;
  lineIndex: number;
  missCount: number;
  testCount: number;
  lastMissed?: string;
  lastOutcome?: 'hit' | 'miss'; // result of the line's most recent first try
}

export interface Attempt {
  poemId: string;
  date: string;
  firstPassMisses: number[];
  totalLines: number;
  lines?: number[]; // only for partial sessions (missed lines only): the lines asked
}

// Poems can be sorted into folders, at most one folder per poem.
export interface Folder {
  id: string;
  name: string;
}

export interface Backup {
  version: 1;
  folders?: Folder[]; // absent in backups made before folders existed
  groups?: Group[]; // absent in backups made before groups existed
  poems: Poem[];
  lineStats: LineStats[];
  attempts: Attempt[];
}

export function today(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Another poem with the same title and author, ignoring case and surrounding spaces.
export function findDuplicate<T extends { id: string; title: string; author: string }>(poems: T[], title: string, author: string, exceptId?: string): T | undefined {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  return poems.find((p) => p.id !== exceptId && same(p.title, title) && same(p.author, author));
}
