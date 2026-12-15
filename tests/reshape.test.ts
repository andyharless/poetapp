import { describe, expect, it } from 'vitest';
import type { Attempt, LineStats, Poem } from '../src/model';
import { describe as say, recordFrom, reshape, startsOf, type History } from '../src/reshape';

const poem = (id: string, n: number, over: Partial<Poem> = {}): Poem => ({
  id,
  title: id,
  author: 'Dante Alighieri',
  lines: Array.from({ length: n }, (_, i) => `${id} ${i + 1}`),
  breakBefore: Array.from({ length: n }, (_, i) => i === 2),
  createdAt: '2026-12-07',
  groupId: 'g',
  ...over,
});
const stat = (poemId: string, lineIndex: number, missCount = 1): LineStats => ({ poemId, lineIndex, missCount, testCount: 2 });
const run = (poemId: string, date: string, totalLines: number, firstPassMisses: number[] = []): Attempt => ({ poemId, date, totalLines, firstPassMisses });
const history = (p: Poem, attempts: Attempt[] = []): History => ({ poem: p, lineStats: p.lines.map((_, i) => stat(p.id, i)), attempts });
let n = 0;
const ids = () => `new${++n}`;

describe('reshape', () => {
  // a: 4 lines (0-3), b: 3 lines (4-6)
  const a = poem('a', 4, { lastTested: '2026-12-10', passStreak: 2, lastPassed: '2026-12-10', lastFirstPassMisses: 0 });
  const b = poem('b', 3);
  const old = () => [
    history(a, [run('a', '2026-12-09', 4), run('a', '2026-12-10', 4)]),
    history(b, [run('b', '2026-12-10', 3, [1]), { ...run('b', '2026-12-11', 3, [0]), lines: [0] }]),
  ];

  it('finds where the sections start', () => {
    expect(startsOf([a, b])).toEqual([0, 4]);
  });

  it('leaves the text alone when the starts are the same', () => {
    const r = reshape(old(), [0, 4], ids);
    expect(r.sections.map((s) => s.changed)).toEqual([false, false]);
    expect(r.removed).toEqual([]);
  });

  it('moves a break, taking the lines and their history along', () => {
    // a's last line moves to b
    const r = reshape(old(), [0, 3], ids);
    const [na, nb] = r.sections;
    expect(na.poem.id).toBe('a');
    expect(nb.poem.id).toBe('b');
    expect(na.poem.lines).toEqual(['a 1', 'a 2', 'a 3']);
    expect(nb.poem.lines).toEqual(['a 4', 'b 1', 'b 2', 'b 3']);
    expect(nb.poem.breakBefore[0]).toBe(false);
    expect(nb.lineStats.map((s) => [s.poemId, s.lineIndex])).toEqual([['b', 0], ['b', 1], ['b', 2], ['b', 3]]);
    // a's run-throughs asked every line of the shorter a, so they still count
    expect(na.attempts.every((x) => !x.lines && x.totalLines === 3)).toBe(true);
    expect(na.poem).toMatchObject({ lastTested: '2026-12-10', passStreak: 2 });
    // b's no longer asked every line of the longer b: they count as practice of the lines they asked
    expect(nb.attempts).toEqual([
      { poemId: 'b', date: '2026-12-09', totalLines: 4, firstPassMisses: [], lines: [0] },
      { poemId: 'b', date: '2026-12-10', totalLines: 4, firstPassMisses: [], lines: [0] },
      { poemId: 'b', date: '2026-12-10', totalLines: 4, firstPassMisses: [2], lines: [1, 2, 3] },
      { poemId: 'b', date: '2026-12-11', totalLines: 4, firstPassMisses: [1], lines: [1] },
    ]);
    expect(nb.poem.lastTested).toBeUndefined();
  });

  it('merges two neighbors into the first', () => {
    const r = reshape(old(), [0], ids);
    expect(r.removed).toEqual(['b']);
    expect(r.sections).toHaveLength(1);
    const [m] = r.sections;
    expect(m.poem.id).toBe('a');
    expect(m.poem.lines).toHaveLength(7);
    expect(m.poem.breakBefore).toEqual([false, false, true, false, false, false, true]);
    expect(m.lineStats.map((s) => s.lineIndex)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(m.attempts.filter((x) => !x.lines)).toEqual([]);
  });

  it('splits a section, so each part keeps its run-throughs', () => {
    const r = reshape(old(), [0, 2, 4], ids);
    const [p1, p2, p3] = r.sections;
    expect(p1.poem.id).toBe('a');
    expect(p2.poem.id).toMatch(/^new/);
    expect(p3.changed).toBe(false);
    expect(p2.poem.lines).toEqual(['a 3', 'a 4']);
    expect(p2.poem.breakBefore).toEqual([false, false]);
    expect(p2.attempts.map((x) => [x.poemId, x.totalLines, x.lines])).toEqual([
      [p2.poem.id, 2, undefined],
      [p2.poem.id, 2, undefined],
    ]);
    expect(p2.poem).toMatchObject({ lastTested: '2026-12-10', lastPassed: '2026-12-10', passStreak: 2, lastFirstPassMisses: 0 });
    expect(p2.lineStats.map((s) => [s.poemId, s.lineIndex])).toEqual([[p2.poem.id, 0], [p2.poem.id, 1]]);
  });

  it('splits an ungrouped poem into sections', () => {
    const whole = poem('w', 6, { groupId: undefined, provenance: { added: '2026-12-01', base: 'v1', versions: [], section: { first: 1, last: 6 } } });
    const r = reshape([history(whole, [run('w', '2026-12-05', 6, [4])])], [0, 3], ids);
    const [s1, s2] = r.sections;
    expect(s1.poem.id).toBe('w');
    expect(s1.poem).toMatchObject({ lastTested: '2026-12-05', lastFirstPassMisses: 0, lastPassed: '2026-12-05', passStreak: 1 });
    expect(s2.poem).toMatchObject({ lastTested: '2026-12-05', lastFirstPassMisses: 1, passStreak: 0 });
    expect(s2.attempts[0].firstPassMisses).toEqual([1]);
    expect(s1.poem.provenance).toEqual({ added: '2026-12-01', base: 'v1', versions: [] });
  });

  it('works out a record from run-throughs only', () => {
    expect(recordFrom([])).toEqual({ lastTested: undefined, lastFirstPassMisses: undefined, lastPassed: undefined, passStreak: 0 });
    expect(recordFrom([run('a', '2026-12-02', 3, [1]), run('a', '2026-12-01', 3), { ...run('a', '2026-12-03', 3), lines: [0] }])).toEqual({
      lastTested: '2026-12-02',
      lastFirstPassMisses: 1,
      lastPassed: '2026-12-01',
      passStreak: 0,
    });
  });

  it('says how the count changes', () => {
    expect(say(3, 3)).toBe('Still 3 sections.');
    expect(say(1, 2)).toBe('1 section becomes 2.');
    expect(say(3, 2)).toBe('3 sections become 2.');
  });

  it('keeps each line’s division marks where it lands', () => {
    const x = poem('x', 4, { continues: [false, true, false, true], breakBefore: [false, false, false, false] });
    const y = poem('y', 2, { breakBefore: [false, false] });
    const r = reshape([history(x), history(y)], [0, 2], ids);
    expect(r.sections.map((s) => s.poem.continues)).toEqual([[false, true], [false, true, false, false]]);
    const whole = reshape([history(y), history(poem('z', 1, { breakBefore: [false] }))], [0], ids);
    expect('continues' in whole.sections[0].poem).toBe(false);
  });

  it('keeps a section’s name only while its first line stays put', () => {
    const named = () => [history(poem('a', 4, { sectionName: 'I' })), history(poem('b', 3, { sectionName: 'II' }))];
    const moved = reshape(named(), [0, 5], ids);
    expect(moved.sections.map((s) => s.poem.sectionName)).toEqual(['I', undefined]);
    expect('sectionName' in moved.sections[1].poem).toBe(false);
    const split = reshape(named(), [0, 2, 4], ids);
    expect(split.sections.map((s) => s.poem.sectionName)).toEqual(['I', undefined, 'II']);
    const merged = reshape(named(), [0], ids);
    expect(merged.sections.map((s) => s.poem.sectionName)).toEqual(['I']);
  });
});
