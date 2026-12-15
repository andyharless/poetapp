import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore } from 'idb';
import { firstLineOf, lineRanges, renumbered, sectionsOf } from './groups';
import { newId, type Attempt, type Backup, type Folder, type Group, type LineStats, type Poem } from './model';
import { remapAttempt, remapLineStats } from './remap';
import { reshape } from './reshape';
import { lastPassDate, passStreak } from './session';

interface PoetDB extends DBSchema {
  folders: { key: string; value: Folder };
  groups: { key: string; value: Group };
  poems: { key: string; value: Poem };
  lineStats: { key: [string, number]; value: LineStats; indexes: { byPoem: string } };
  attempts: { key: number; value: Attempt; indexes: { byPoem: string } };
}

let dbPromise: Promise<IDBPDatabase<PoetDB>> | undefined;

function db() {
  // The database keeps its original 'poetapp' name so existing data survives the rename.
  dbPromise ??= openDB<PoetDB>('poetapp', 5, {
    async upgrade(d, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) {
        d.createObjectStore('poems', { keyPath: 'id' });
        d.createObjectStore('lineStats', { keyPath: ['poemId', 'lineIndex'] }).createIndex(
          'byPoem',
          'poemId',
        );
        d.createObjectStore('attempts', { autoIncrement: true }).createIndex('byPoem', 'poemId');
      }
      if (oldVersion >= 1 && oldVersion < 3) {
        // v2 records the last passed date on each poem and v3 the pass streak; derive them
        // from past attempts.
        const attempts = await tx.objectStore('attempts').getAll();
        for (const p of await tx.objectStore('poems').getAll()) {
          const mine = attempts.filter((a) => a.poemId === p.id);
          if (oldVersion < 2) p.lastPassed = lastPassDate(mine);
          p.passStreak = passStreak(mine);
          await tx.objectStore('poems').put(p);
        }
      }
      if (oldVersion < 4) d.createObjectStore('folders', { keyPath: 'id' });
      if (oldVersion < 5) d.createObjectStore('groups', { keyPath: 'id' });
    },
  });
  return dbPromise;
}

export async function requestPersistence() {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // best effort only
  }
}

export async function listPoems(): Promise<Poem[]> {
  return (await db()).getAll('poems');
}

export async function getPoem(id: string): Promise<Poem | undefined> {
  return (await db()).get('poems', id);
}

export async function savePoem(poem: Poem) {
  await (await db()).put('poems', poem);
}

// Saves an edited poem. `map` sends each old line index to its new one (or
// undefined if removed), so per-line history follows the lines it belongs to.
export async function updatePoem(poem: Poem, map: (number | undefined)[]) {
  const d = await db();
  const tx = d.transaction(['poems', 'lineStats', 'attempts'], 'readwrite');
  const stats = tx.objectStore('lineStats');
  const old = await stats.index('byPoem').getAll(poem.id);
  for await (const c of stats.index('byPoem').iterate(poem.id)) await c.delete();
  for (const st of remapLineStats(old, map)) await stats.put(st);
  for await (const c of tx.objectStore('attempts').index('byPoem').iterate(poem.id)) {
    await c.update(remapAttempt(c.value, map));
  }
  await tx.objectStore('poems').put(poem);
  await tx.done;
}

export async function getLineStats(poemId: string): Promise<LineStats[]> {
  return (await db()).getAllFromIndex('lineStats', 'byPoem', poemId);
}

export async function getAttempts(poemId: string): Promise<Attempt[]> {
  return (await db()).getAllFromIndex('attempts', 'byPoem', poemId);
}

export async function saveResult(poem: Poem, lineStats: LineStats[], attempt: Attempt) {
  const d = await db();
  const tx = d.transaction(['poems', 'lineStats', 'attempts'], 'readwrite');
  await Promise.all([
    tx.objectStore('poems').put(poem),
    ...lineStats.map((s) => tx.objectStore('lineStats').put(s)),
    tx.objectStore('attempts').add(attempt),
    tx.done,
  ]);
}

// Saves a whole-poem run-through: each section's result and the group's own record, all together.
export async function saveGroupRun(group: Group, results: { poem: Poem; lineStats: LineStats[]; attempt: Attempt }[]) {
  const d = await db();
  const tx = d.transaction(['groups', 'poems', 'lineStats', 'attempts'], 'readwrite');
  await Promise.all([
    tx.objectStore('groups').put(group),
    ...results.flatMap((r) => [
      tx.objectStore('poems').put(r.poem),
      ...r.lineStats.map((s) => tx.objectStore('lineStats').put(s)),
      tx.objectStore('attempts').add(r.attempt),
    ]),
    tx.done,
  ]);
}

export async function listFolders(): Promise<Folder[]> {
  return (await db()).getAll('folders');
}

export async function saveFolder(folder: Folder) {
  await (await db()).put('folders', folder);
}

// Deletes a folder. Its poems become unfiled; no poems are deleted.
export async function deleteFolder(id: string) {
  const d = await db();
  const tx = d.transaction(['folders', 'poems'], 'readwrite');
  for await (const c of tx.objectStore('poems').iterate()) {
    if (c.value.folderId === id) await c.update({ ...c.value, folderId: undefined });
  }
  await tx.objectStore('folders').delete(id);
  await tx.done;
}

// Deletes a poem and its history. If it was a section, the rest of its group renumber, and a group left
// with no sections goes too.
export async function deletePoem(id: string) {
  const groupId = (await getPoem(id))?.groupId;
  const d = await db();
  const tx = d.transaction(['poems', 'lineStats', 'attempts'], 'readwrite');
  const stats = tx.objectStore('lineStats');
  const attempts = tx.objectStore('attempts');
  for await (const c of stats.index('byPoem').iterate(id)) c.delete();
  for await (const c of attempts.index('byPoem').iterate(id)) c.delete();
  await tx.objectStore('poems').delete(id);
  await tx.done;
  if (groupId) await renumberGroup(groupId);
}

export async function listGroups(): Promise<Group[]> {
  return (await db()).getAll('groups');
}

export async function getGroup(id: string): Promise<Group | undefined> {
  return (await db()).get('groups', id);
}

// Saves a group and makes `sections`, in this order, its sections: each gets the group's id, its place, a
// title with its line numbers, and the group's author and folder. Any other poem that was in the group
// leaves it. Used to add a new group, to group existing poems, and after renaming or moving a group.
export async function saveGroup(group: Group, sections: Poem[]) {
  const d = await db();
  const tx = d.transaction(['groups', 'poems'], 'readwrite');
  await release(tx.objectStore('poems'), group.id, new Set(sections.map((p) => p.id)));
  // every section is put, since one may come with a new name that leaves its title as it was
  const fixed = new Map(renumbered(group, sections).map((p) => [p.id, p]));
  for (const p of sections) await tx.objectStore('poems').put(fixed.get(p.id) ?? p);
  await tx.objectStore('groups').put(group);
  await tx.done;
}

// Saves a group after other poems or groups are merged into it (groups.ts mergeInto): its sections take the
// group's id, places and titles, and the groups merged in are removed. Every line keeps its history.
export async function mergeIntoGroup(group: Group, sections: Poem[], removedGroups: string[]) {
  const d = await db();
  const tx = d.transaction(['groups', 'poems'], 'readwrite');
  await release(tx.objectStore('poems'), group.id, new Set(sections.map((p) => p.id)));
  const fixed = new Map(renumbered(group, sections).map((p) => [p.id, p]));
  for (const p of sections) await tx.objectStore('poems').put(fixed.get(p.id) ?? p);
  for (const id of removedGroups) if (id !== group.id) await tx.objectStore('groups').delete(id);
  await tx.objectStore('groups').put(group);
  await tx.done;
}

// Saves a group's sections after a change to their text that keeps every line in place, such as pairing
// lines as halves, and retitles them to match.
export async function saveSectionTexts(group: Group, sections: Poem[]) {
  const d = await db();
  const tx = d.transaction(['groups', 'poems'], 'readwrite');
  const fixed = new Map(renumbered(group, sections).map((p) => [p.id, p]));
  for (const p of sections) await tx.objectStore('poems').put(fixed.get(p.id) ?? p);
  await tx.done;
}

// Gives a group new sections, starting at `starts` (lines of the whole poem, from 0, beginning with 0) and
// saves the group. `sections` are its sections now, in order: for a poem being made into sections, just that
// poem. Lines take their history with them (src/reshape.ts). `names`, one for each new section, are their
// names; without them a section keeps its name if its first line stays put. Returns the poems' ids in their
// new order.
export async function reshapeSections(group: Group, sections: Poem[], starts: number[], names?: (string | undefined)[]): Promise<string[]> {
  const old = await Promise.all(sections.map(async (poem) => ({ poem, lineStats: await getLineStats(poem.id), attempts: await getAttempts(poem.id) })));
  const r = reshape(old, starts, newId);
  if (names) {
    for (const [i, x] of r.sections.entries()) {
      const name = names[i]?.trim();
      if (name === x.poem.sectionName || (!name && !x.poem.sectionName)) continue;
      x.poem = { ...x.poem };
      if (name) x.poem.sectionName = name;
      else delete x.poem.sectionName;
      x.renamed = true;
    }
  }
  const d = await db();
  const tx = d.transaction(['groups', 'poems', 'lineStats', 'attempts'], 'readwrite');
  const stats = tx.objectStore('lineStats');
  const attempts = tx.objectStore('attempts');
  // the old history of every poem that changed or went, then the new history of every section that changed
  const stale = [...r.removed, ...r.sections.filter((x) => x.changed).map((x) => x.poem.id)];
  for (const id of new Set(stale)) {
    for await (const c of stats.index('byPoem').iterate(id)) await c.delete();
    for await (const c of attempts.index('byPoem').iterate(id)) await c.delete();
  }
  for (const id of r.removed) await tx.objectStore('poems').delete(id);
  for (const x of r.sections.filter((x) => x.changed)) {
    for (const st of x.lineStats) await stats.put(st);
    for (const a of x.attempts) await attempts.add(a);
  }
  // every section renumbered and retitled; renumbered leaves out those already right, so put the changed ones too
  const poems = r.sections.map((x) => x.poem);
  const fixed = new Map(renumbered(group, poems).map((p) => [p.id, p]));
  for (const [i, x] of r.sections.entries()) {
    const p = fixed.get(x.poem.id) ?? (x.changed || x.renamed ? poems[i] : undefined);
    if (p) await tx.objectStore('poems').put(p);
  }
  await tx.objectStore('groups').put(group);
  await tx.done;
  return poems.map((p) => p.id);
}

// Takes the group's id off its poems, except those in `keep`.
async function release(poems: IDBPObjectStore<PoetDB, ('groups' | 'poems')[], 'poems', 'readwrite'>, groupId: string, keep: Set<string>) {
  for await (const c of poems.iterate()) {
    if (c.value.groupId === groupId && !keep.has(c.value.id)) {
      const { groupId: _g, groupOrder: _o, sectionName: _n, ...rest } = c.value;
      await c.update(rest);
    }
  }
}

// Renumbers a group's sections and retitles them after one is edited or deleted. Deletes the group if it
// has no sections left.
export async function renumberGroup(groupId: string) {
  const group = await getGroup(groupId);
  if (!group) return;
  const sections = sectionsOf(groupId, await listPoems());
  if (sections.length === 0) await (await db()).delete('groups', groupId);
  else await saveGroup(group, sections);
}

// The sections become separate poems again, keeping their titles, history and line numbers.
export async function ungroup(groupId: string) {
  const group = await getGroup(groupId);
  const sections = sectionsOf(groupId, await listPoems());
  const ranges = lineRanges(sections, group?.firstLine);
  const d = await db();
  const tx = d.transaction(['groups', 'poems'], 'readwrite');
  for (const [i, p] of sections.entries()) {
    // the name stays in the title; on its own it means nothing outside a group
    const { groupId: _g, groupOrder: _o, firstLine: _f, sectionName: _n, ...rest } = p;
    const poem: Poem = rest;
    if (ranges[i].first !== firstLineOf(poem)) poem.firstLine = ranges[i].first;
    await tx.objectStore('poems').put(poem);
  }
  await release(tx.objectStore('poems'), groupId, new Set());
  await tx.objectStore('groups').delete(groupId);
  await tx.done;
}

// Deletes a group with all its sections and their history.
export async function deleteGroup(groupId: string) {
  const d = await db();
  const tx = d.transaction(['groups', 'poems', 'lineStats', 'attempts'], 'readwrite');
  const ids: string[] = [];
  for await (const c of tx.objectStore('poems').iterate()) {
    if (c.value.groupId === groupId) {
      ids.push(c.value.id);
      await c.delete();
    }
  }
  for (const id of ids) {
    for await (const c of tx.objectStore('lineStats').index('byPoem').iterate(id)) await c.delete();
    for await (const c of tx.objectStore('attempts').index('byPoem').iterate(id)) await c.delete();
  }
  await tx.objectStore('groups').delete(groupId);
  await tx.done;
}

export async function exportAll(): Promise<Backup> {
  const d = await db();
  return {
    version: 1,
    folders: await d.getAll('folders'),
    groups: await d.getAll('groups'),
    poems: await d.getAll('poems'),
    lineStats: await d.getAll('lineStats'),
    attempts: await d.getAll('attempts'),
  };
}

// Merges into existing data; folders, groups and poems with the same id are overwritten.
export async function importAll(b: Backup) {
  if (b?.version !== 1 || !Array.isArray(b.poems)) throw new Error('Not a Rhapsode backup file');
  const d = await db();
  const tx = d.transaction(['folders', 'groups', 'poems', 'lineStats', 'attempts'], 'readwrite');
  for (const f of b.folders ?? []) tx.objectStore('folders').put(f);
  for (const g of b.groups ?? []) tx.objectStore('groups').put(g);
  const ids = new Set(b.poems.map((p) => p.id));
  for (const p of b.poems) {
    // backups made before lastPassed or passStreak existed
    const mine = b.attempts.filter((a) => a.poemId === p.id);
    tx.objectStore('poems').put({
      ...p,
      lastPassed: p.lastPassed ?? lastPassDate(mine),
      passStreak: p.passStreak ?? passStreak(mine),
    });
  }
  for (const s of b.lineStats) if (ids.has(s.poemId)) tx.objectStore('lineStats').put(s);
  const attempts = tx.objectStore('attempts');
  for (const a of b.attempts) {
    if (!ids.has(a.poemId)) continue;
    // avoid duplicating attempts already present
    const existing = await attempts.index('byPoem').getAll(a.poemId);
    if (!existing.some((e) => e.date === a.date && e.firstPassMisses.join() === a.firstPassMisses.join())) {
      attempts.add(a);
    }
  }
  await tx.done;
  // sections' line numbers, titles, author and folder follow their group's
  for (const g of b.groups ?? []) await renumberGroup(g.id);
}
