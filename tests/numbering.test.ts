import { describe, expect, it } from 'vitest';
import { afterLines, hasParts, isLineNumber, labelText, labels, lineName, linesAfter, linesText, pairHalves, poemLineCount, rangeText, readLineNumber, stored } from '../src/numbering';

describe('numbering', () => {
  it('numbers practice lines from 1 when no line is divided', () => {
    expect(labels(3).map(labelText)).toEqual(['1', '2', '3']);
  });

  it('gives a line’s parts one number, with letters after the first', () => {
    const ls = labels(5, { continues: [false, true, false, true, true] });
    expect(ls.map(labelText)).toEqual(['1', '1b', '2', '2b', '2c']);
    expect(ls.map((l) => l.parts)).toEqual([2, 2, 3, 3, 3]);
  });

  it('starts at the first line it is given', () => {
    expect(labels(3, { continues: [false, true, false], firstLine: 390 }).map(labelText)).toEqual(['390', '390b', '391']);
  });

  it('ignores a mark on the first line', () => {
    expect(labels(2, { continues: [true, true] }).map(labelText)).toEqual(['1', '1b']);
  });

  it('names lines for the practice banner', () => {
    const ls = labels(3, { continues: [false, false, true], firstLine: 22 });
    expect(lineName(ls[0])).toBe('Line 22');
    expect(lineName(ls[1])).toBe('Line 23, first half');
    expect(lineName(ls[2])).toBe('Line 23, second half');
    expect(lineName(labels(3, { continues: [false, true, true] })[2])).toBe('Line 1, part 3 of 3');
  });

  it('counts poem lines', () => {
    expect(poemLineCount(4, [false, true, false, true])).toBe(2);
    expect(poemLineCount(4)).toBe(4);
    expect(linesText(2, 4)).toBe('2 lines, 4 to practice');
    expect(linesText(1, 1)).toBe('1 line');
    expect(hasParts([true, false])).toBe(false);
    expect(hasParts([false, true])).toBe(true);
  });

  it('stores marks only when a line is divided', () => {
    expect(stored([false, false], 2)).toBeUndefined();
    expect(stored(undefined, 2)).toBeUndefined();
    expect(stored([false, true], 3)).toEqual([false, true, false]);
  });
});

describe('pairHalves', () => {
  const text = (n: number, breaks: number[] = []) => ({
    lines: Array.from({ length: n }, (_, i) => `l${i}`),
    breakBefore: Array.from({ length: n }, (_, i) => breaks.includes(i)),
  });

  it('pairs every two lines', () => {
    const r = pairHalves(text(4));
    expect(r.continues).toEqual([false, true, false, true]);
    expect(r.pairs).toBe(2);
    expect(r.left).toEqual([]);
  });

  it('starts again after a stanza break and leaves an odd line whole', () => {
    const r = pairHalves(text(5, [3]));
    expect(r.continues).toEqual([false, true, false, false, true]);
    expect(r.left).toEqual([2]);
  });

  it('keeps lines already in parts and never pairs across a section start', () => {
    const r = pairHalves({ ...text(6), continues: [false, true, false, false, false, false] }, [0, 3]);
    expect(r.continues).toEqual([false, true, false, false, true, false]);
    expect(r.left).toEqual([2, 5]);
    expect(r.endsUnpaired).toEqual([0]);
  });
});

describe('epigraphs before line 1', () => {
  it('counts up from below 1, skipping 0', () => {
    expect(labels(5, { firstLine: -3 }).map((l) => l.n)).toEqual([-3, -2, -1, 1, 2]);
    expect(labels(4, { firstLine: -1, continues: [false, true, false, true] }).map(labelText)).toEqual(['-1', '-1b', '1', '1b']);
  });

  it('steps through line numbers without a line 0', () => {
    expect(afterLines(-1, 1)).toBe(1);
    expect(afterLines(-3, 5)).toBe(3);
    expect(afterLines(2, -3)).toBe(-2);
    expect(afterLines(390, 2)).toBe(392);
    expect(linesAfter(-3, 2)).toBe(4);
    expect(linesAfter(2, -2)).toBe(-3);
    expect(linesAfter(1, 43)).toBe(42);
  });

  it('reads typed line numbers, minus signs and dashes included', () => {
    expect(readLineNumber('-3')).toBe(-3);
    expect(readLineNumber(' −12 ')).toBe(-12);
    expect(readLineNumber('–2')).toBe(-2);
    expect(readLineNumber('390')).toBe(390);
    expect(readLineNumber('0')).toBeUndefined();
    expect(readLineNumber('1.5')).toBeUndefined();
    expect(readLineNumber('3-')).toBeUndefined();
    expect(isLineNumber(-1)).toBe(true);
    expect(isLineNumber(0)).toBe(false);
  });

  it('writes ranges with “to” when a number is below 1', () => {
    expect(rangeText(1, 42)).toBe('1-42');
    expect(rangeText(-3, 12)).toBe('-3 to 12');
    expect(rangeText(-5, -2)).toBe('-5 to -2');
  });
});
