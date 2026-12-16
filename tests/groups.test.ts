import { describe, expect, it } from 'vitest';
import {
  combine,
  finishedSections,
  firstLineOf,
  baseTitle,
  belongsTo,
  groupable,
  mergeInto,
  orderKey,
  placeAdditions,
  statedFirstLine,
  groupOffers,
  nameFrom,
  romanValue,
  sectionOrder,
  groupStatus,
  lineRanges,
  locate,
  nextSection,
  oldestDate,
  parseSectionTitle,
  perSection,
  poemLabels,
  recordRun,
  renumbered,
  sectionLabels,
  sectionRuns,
  sectionsOf,
  transitionLines,
  unpassed,
} from '../src/groups';
import { applyResult } from '../src/session';
import type { Group, Poem } from '../src/model';

const poem = (id: string, n: number, over: Partial<Poem> = {}): Poem => ({
  id,
  title: id,
  author: 'Dante Alighieri',
  lines: Array.from({ length: n }, (_, i) => `${id} ${i + 1}`),
  breakBefore: new Array<boolean>(n).fill(false),
  createdAt: '2026-12-07',
  ...over,
});

const group: Group = { id: 'g', title: 'Inferno II', author: 'Dante Alighieri', folderId: 'f', createdAt: '2026-12-07' };

describe('groups', () => {
  it('numbers sections from the group’s first line, counting a divided line once', () => {
    const halves = poem('a', 4, { continues: [false, true, false, true] });
    expect(lineRanges([halves, poem('b', 2)], 390)).toEqual([
      { first: 390, last: 391 },
      { first: 392, last: 393 },
    ]);
    expect(sectionLabels([halves, poem('b', 1)])[1].map((l) => l.n)).toEqual([3]);
    expect(renumbered({ ...group, firstLine: 390 }, [halves]).map((p) => p.title)).toEqual(['Inferno II, lines 390-391']);
    expect(combine([halves, poem('b', 1)]).continues).toEqual([false, true, false, true, false]);
  });

  it('numbers an ungrouped poem from its own first line or the section it came from', () => {
    expect(firstLineOf(poem('a', 1))).toBe(1);
    expect(firstLineOf(poem('a', 1, { firstLine: 7 }))).toBe(7);
    const p = poem('a', 2, { provenance: { added: '2026-12-01', base: 'x', versions: [], section: { first: 43, last: 44 } } });
    expect(poemLabels(p).map((l) => l.n)).toEqual([43, 44]);
  });

  it('lists a group’s sections in order', () => {
    const poems = [poem('b', 2, { groupId: 'g', groupOrder: 2 }), poem('x', 1), poem('a', 3, { groupId: 'g', groupOrder: 1 })];
    expect(sectionsOf('g', poems).map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('numbers lines on from the previous section', () => {
    expect(lineRanges([poem('a', 3), poem('b', 2), poem('c', 1)])).toEqual([
      { first: 1, last: 3 },
      { first: 4, last: 5 },
      { first: 6, last: 6 },
    ]);
  });

  it('renumbers and retitles sections, returning only the ones that change', () => {
    const a = poem('a', 3, { groupId: 'g', groupOrder: 1, title: 'Inferno II, lines 1-3', folderId: 'f' });
    const b = poem('b', 4, { title: 'Inferno II, lines 4-5' });
    const out = renumbered(group, [a, b]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 'b', groupId: 'g', groupOrder: 2, title: 'Inferno II, lines 4-7', folderId: 'f' });
    expect(renumbered({ ...group, title: 'Canto II' }, [a]).map((p) => p.title)).toEqual(['Canto II, lines 1-3']);
  });

  it('reads section titles', () => {
    expect(parseSectionTitle('Inferno II, lines 1-42')).toEqual({ base: 'Inferno II', first: 1, last: 42 });
    expect(parseSectionTitle('Inferno II, line 142')).toEqual({ base: 'Inferno II', first: 142, last: 142 });
    expect(parseSectionTitle('Inferno II')).toBeUndefined();
    expect(parseSectionTitle('X, lines 9-3')).toBeUndefined();
  });

  it('offers to group sections added before groups existed', () => {
    const from = { added: '2026-12-07', file: 'inferno-ii.versions.json', base: 'a', versions: [] };
    const s1 = poem('s1', 42, { title: 'Inferno II, lines 1-42', provenance: { ...from, section: { first: 1, last: 42 } } });
    const s2 = poem('s2', 46, { title: 'Inferno II, lines 43-88', provenance: { ...from, section: { first: 43, last: 88 } } });
    const offers = groupOffers([s2, poem('other', 3), s1], new Set());
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ title: 'Inferno II', author: 'Dante Alighieri' });
    expect(offers[0].sections.map((p) => p.id)).toEqual(['s1', 's2']);
    // not when grouped already, when there's a gap, or when only one section is left
    expect(groupOffers([{ ...s1, groupId: 'g' }, { ...s2, groupId: 'g' }], new Set(['g']))).toEqual([]);
    expect(groupOffers([s1, { ...s2, title: 'Inferno II, lines 50-88' }], new Set())).toEqual([]);
    // a passage can start at any line
    const later = groupOffers([{ ...s1, title: 'Inferno II, lines 100-148' }, { ...s2, title: 'Inferno II, lines 149-187' }], new Set());
    expect(later.map((o) => o.firstLine)).toEqual([100]);
    expect(groupOffers([s1], new Set())).toEqual([]);
    // different files or authors make different poems
    expect(groupOffers([s1, { ...s2, provenance: { ...s2.provenance!, file: 'other.json' } }], new Set())).toEqual([]);
    expect(groupOffers([s1, { ...s2, author: 'Someone' }], new Set())).toEqual([]);
  });

  it('offers sections made by hand too', () => {
    const offers = groupOffers([poem('a', 2, { title: 'Lycidas, lines 1-2' }), poem('b', 2, { title: 'Lycidas, lines 3-4' })], new Set());
    expect(offers.map((o) => o.title)).toEqual(['Lycidas']);
  });

  it('suggests the first section not passed yet, then the one passed longest ago', () => {
    const a = poem('a', 1, { lastPassed: '2026-12-01' });
    const b = poem('b', 1, { lastPassed: '2026-11-01' });
    const c = poem('c', 1);
    expect(nextSection([a, c, b])).toEqual({ poem: c, why: 'unpassed' });
    expect(nextSection([a, b])).toEqual({ poem: b, why: 'oldest' });
  });

  it('sorts a group by its most neglected section', () => {
    expect(oldestDate([poem('a', 1, { lastTested: '2026-12-01' }), poem('b', 1, { lastTested: '2026-11-01' })], 'lastTested')).toBe('2026-11-01');
    expect(oldestDate([poem('a', 1, { lastTested: '2026-12-01' }), poem('b', 1)], 'lastTested')).toBe('');
  });

  it('says how far along the group is', () => {
    const passed = { lastTested: '2026-12-01', lastPassed: '2026-12-01' };
    expect(groupStatus(group, [poem('a', 1), poem('b', 1)])).toBe('Never tested');
    expect(groupStatus(group, [poem('a', 1, passed), poem('b', 1), poem('c', 1)])).toBe('1 of 3 sections passed');
    expect(groupStatus(group, [poem('a', 1, passed), poem('b', 1, passed)])).toBe('every section passed');
    expect(groupStatus({ ...group, lastTested: '2026-12-02', lastPassed: '2026-12-02', passStreak: 2 }, [poem('a', 1, passed)])).toBe(
      'whole poem passed, 2 in a row',
    );
    expect(groupStatus({ ...group, lastTested: '2026-12-03', lastPassed: '2026-12-02', passStreak: 0 }, [poem('a', 1, passed)])).toBe(
      'whole poem last passed 2026-12-02',
    );
    expect(unpassed([poem('a', 1, passed), poem('b', 1)]).map((p) => p.id)).toEqual(['b']);
  });

  it('keeps the whole poem’s own record', () => {
    const clean = recordRun(group, 0, '2026-12-12');
    expect(clean).toMatchObject({ lastTested: '2026-12-12', lastFirstPassMisses: 0, lastPassed: '2026-12-12', passStreak: 1 });
    expect(recordRun(clean, 0, '2026-12-13').passStreak).toBe(2);
    expect(recordRun(clean, 3, '2026-12-13')).toMatchObject({ lastTested: '2026-12-13', lastFirstPassMisses: 3, lastPassed: '2026-12-12', passStreak: 0 });
  });

  it('counts a whole-poem run as a run-through of each section', () => {
    const sections = [poem('a', 3), poem('b', 2, { passStreak: 4, lastPassed: '2026-12-01' })];
    const { starts } = combine(sections);
    // line 2 of the whole poem is in section a; section b is clean
    const runs = sectionRuns(sections, starts, [1]);
    expect(runs.map((r) => [r.lines, r.firstPassMisses])).toEqual([
      [[0, 1, 2], [1]],
      [[0, 1], []],
    ]);
    const a = applyResult(sections[0], runs[0], [], '2026-12-12', false);
    const b = applyResult(sections[1], runs[1], [], '2026-12-12', false);
    expect(a.poem).toMatchObject({ lastTested: '2026-12-12', lastFirstPassMisses: 1, passStreak: 0 });
    expect(a.attempt.lines).toBeUndefined();
    expect(b.poem).toMatchObject({ lastTested: '2026-12-12', lastPassed: '2026-12-12', passStreak: 5 });
    expect(b.lineStats.map((st) => st.lastOutcome)).toEqual(['hit', 'hit']);
  });

  it('finds the sections a stopped whole-poem run has finished', () => {
    const sections = [poem('a', 3), poem('b', 2), poem('c', 4)];
    const { starts } = combine(sections);
    expect(finishedSections(sections, starts, 0)).toEqual([]);
    expect(finishedSections(sections, starts, 2)).toEqual([]);
    expect(finishedSections(sections, starts, 3)).toEqual([0]);
    expect(finishedSections(sections, starts, 4)).toEqual([0]);
    expect(finishedSections(sections, starts, 5)).toEqual([0, 1]);
    // a miss in a finished section counts there; one in the section in progress is left out
    const runs = sectionRuns(sections, starts, [1, 6]);
    expect(runs[0].firstPassMisses).toEqual([1]);
    expect(runs[1].firstPassMisses).toEqual([]);
  });

  it('joins the sections into one text', () => {
    const text = combine([poem('a', 3), poem('b', 1), poem('c', 2)]);
    expect(text.lines).toEqual(['a 1', 'a 2', 'a 3', 'b 1', 'c 1', 'c 2']);
    expect(text.starts).toEqual([0, 3, 4]);
    expect(locate(text.starts, 0)).toEqual({ section: 0, line: 0 });
    expect(locate(text.starts, 3)).toEqual({ section: 1, line: 0 });
    expect(locate(text.starts, 5)).toEqual({ section: 2, line: 1 });
    expect(perSection(text.starts, [1, 3, 4, 5])).toEqual([[1], [0], [0, 1]]);
  });

  it('asks the first line or two after each section break', () => {
    expect(transitionLines([poem('a', 3), poem('b', 1), poem('c', 2)])).toEqual([3, 4, 5]);
    expect(transitionLines([poem('a', 3)])).toEqual([]);
  });

  it('titles a named section by its name, the others by their lines', () => {
    const out = renumbered(group, [poem('a', 3, { sectionName: 'I' }), poem('b', 2)]);
    expect(out.map((p) => p.title)).toEqual(['Inferno II, I', 'Inferno II, lines 4-5']);
  });

  it('takes a section’s name from its old title', () => {
    expect(nameFrom('Inferno II, Canto I', 'Inferno II')).toBe('Canto I');
    expect(nameFrom('inferno ii, Proem', 'Inferno II')).toBe('Proem');
    expect(nameFrom('Inferno II, lines 1-42', 'Inferno II')).toBeUndefined();
    expect(nameFrom('Inferno II', 'Inferno II')).toBeUndefined();
    expect(nameFrom('The Fire Sermon', 'The Waste Land')).toBe('The Fire Sermon');
  });

  it('guesses the order from line numbers, then numerals, then titles', () => {
    expect(romanValue('XIV')).toBe(14);
    expect(romanValue('iv')).toBe(4);
    expect(romanValue('Proem')).toBeUndefined();
    const t = (title: string) => poem(title, 1, { title });
    const order = sectionOrder([t('Ode, X'), t('Ode, II'), t('Ode, Envoi'), t('Ode, IV-IX'), t('Ode, I')], 'Ode').map((p) => p.title);
    expect(order).toEqual(['Ode, I', 'Ode, II', 'Ode, IV-IX', 'Ode, X', 'Ode, Envoi']);
    const lines = sectionOrder([t('Iliad 6, lines 50-99'), t('Iliad 6, lines 1-49'), t('Iliad 6, 10 Hector')], 'Iliad 6').map((p) => p.title);
    expect(lines).toEqual(['Iliad 6, lines 1-49', 'Iliad 6, 10 Hector', 'Iliad 6, lines 50-99']);
  });

  it('finds poems to group and a title for the whole', () => {
    const a = poem('a', 1, { title: 'Ode, I' });
    const b = poem('b', 1, { title: 'Ode, II' });
    const c = poem('c', 1, { title: 'Tears, Idle Tears' });
    const other = poem('d', 1, { title: 'Ode, III', author: 'Keats' });
    const grouped = poem('e', 1, { title: 'Ode, IV', groupId: 'g' });
    expect(groupable(a, [a, b, c, other, grouped], new Set(['g'])).map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(baseTitle(a, [a, b, c])).toBe('Ode');
    expect(baseTitle(c, [a, b, c])).toBe('Tears, Idle Tears');
    expect(baseTitle(poem('f', 1, { title: 'Ode, lines 1-9' }), [])).toBe('Ode');
    expect(belongsTo('Ode, II', 'Ode')).toBe(true);
    expect(belongsTo('Ode, lines 1-9', 'ode')).toBe(true);
    expect(belongsTo('Odes', 'Ode')).toBe(false);
  });

  it('places added pieces among the sections by their titles', () => {
    const t = (title: string) => ({ title });
    expect(orderKey('Ode, IV', 'Ode')).toBe(4);
    expect(orderKey('Ode, lines 9-12', 'Ode')).toBe(9);
    expect(orderKey('Ode, Envoi', 'Ode')).toBeUndefined();
    const out = placeAdditions([t('Ode, I'), t('Ode, III'), t('Ode, V')], [t('Ode, Envoi'), t('Ode, IV'), t('Ode, II')], 'Ode');
    expect(out.map((x) => x.title)).toEqual(['Ode, I', 'Ode, II', 'Ode, III', 'Ode, IV', 'Ode, V', 'Ode, Envoi']);
  });

  it('merges poems and another group into a group', () => {
    const g: Group = { ...group, title: 'Iliad 6', lastTested: '2026-12-10', lastFirstPassMisses: 0, passStreak: 2, lastPassed: '2026-12-10', provenance: { added: '2026-12-01', base: 'a', versions: [] } };
    const a = poem('a', 2, { title: 'Iliad 6, lines 1-2', groupId: 'g', groupOrder: 1 });
    const b = poem('b', 3, { title: 'Iliad 6, lines 3-5', groupId: 'g', groupOrder: 2 });
    const loose = poem('c', 2, { title: 'Iliad 6, Hector', firstLine: 6 });
    const other: Group = { id: 'h', title: 'Iliad 6, end', author: 'Dante Alighieri', createdAt: '2026-12-07', firstLine: 8 };
    const d = poem('d', 1, { groupId: 'h', groupOrder: 1, sectionName: 'Farewell' });
    const additions = [
      { id: 'c', title: loose.title, poems: [loose] },
      { id: 'h', title: other.title, poems: [d], group: other },
    ];
    expect(statedFirstLine(additions[0])).toBe(6);
    expect(statedFirstLine(additions[1])).toBe(8);
    const m = mergeInto(g, [a, b], additions, ['a', 'b', 'c', 'h']);
    expect(m.sections.map((p) => [p.id, p.sectionName])).toEqual([['a', undefined], ['b', undefined], ['c', 'Hector'], ['d', 'Farewell']]);
    expect(m.removedGroups).toEqual(['h']);
    expect(m.group.lastTested).toBeUndefined();
    expect(m.group.passStreak).toBeUndefined();
    expect(m.group.provenance).toEqual(g.provenance);
    expect(m.group.title).toBe('Iliad 6');
    expect(renumbered(m.group, m.sections).map((p) => p.title)).toEqual(['Iliad 6, lines 1-2', 'Iliad 6, lines 3-5', 'Iliad 6, Hector', 'Iliad 6, Farewell']);
    // a piece placed first sets where the numbers start; an unticked group isn't removed
    const first = mergeInto(g, [a, b], additions, ['c', 'a', 'b']);
    expect(first.group.firstLine).toBe(6);
    expect(first.removedGroups).toEqual([]);
  });
});

describe('epigraphs in groups', () => {
  it('numbers an epigraph section below 1 and the poem from 1', () => {
    const epigraph = poem('e', 3, { sectionName: 'Epigraph' });
    const body = poem('b', 4);
    expect(lineRanges([epigraph, body], -3)).toEqual([
      { first: -3, last: -1 },
      { first: 1, last: 4 },
    ]);
    const titles = renumbered({ ...group, firstLine: -3 }, [{ ...poem('x', 2) }, body]).map((p) => p.title);
    expect(titles).toEqual(['Inferno II, lines -3 to -2', 'Inferno II, lines -1 to 3']);
  });

  it('reads section titles with numbers below 1', () => {
    expect(parseSectionTitle('Inferno II, lines -3 to -1')).toEqual({ base: 'Inferno II', first: -3, last: -1 });
    expect(parseSectionTitle('Inferno II, lines -2-5')).toEqual({ base: 'Inferno II', first: -2, last: 5 });
    expect(parseSectionTitle('Inferno II, line −4')).toEqual({ base: 'Inferno II', first: -4, last: -4 });
    expect(parseSectionTitle('Inferno II, lines 0-3')).toBeUndefined();
  });

  it('offers to group an epigraph with the lines after it, across the missing 0', () => {
    const offers = groupOffers([poem('a', 2, { title: 'Lycidas, lines -2 to -1' }), poem('b', 2, { title: 'Lycidas, lines 1-2' })], new Set());
    expect(offers.map((o) => [o.title, o.firstLine, o.sections.map((p) => p.id)])).toEqual([['Lycidas', -2, ['a', 'b']]]);
  });
});
