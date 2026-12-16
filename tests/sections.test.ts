import { describe, expect, it } from 'vitest';
import { compose } from '../src/compare';
import { parseText } from '../src/parse';
import { labels } from '../src/numbering';
import { mapStarts, parseStarts, sectionTitle, split } from '../src/sections';
import { diffLines } from '../src/versions';

describe('sections', () => {
  const text = parseText('a\nb\nc\n\nd\ne\n\nf');

  it('reads start lines, always starting at 1', () => {
    expect(parseStarts('', 6)).toEqual([1]);
    expect(parseStarts('4, 1 6', 6)).toEqual([1, 4, 6]);
    expect(parseStarts('3,3', 6)).toEqual([1, 3]);
    expect(parseStarts('7', 6)).toBe('The text has only 6 lines.');
    expect(parseStarts('x', 6)).toBe('“x” isn’t a line number.');
  });

  it('splits the text, with no stanza break before a section', () => {
    expect(split(text, [1, 4])).toEqual([
      { first: 1, last: 3, text: { lines: ['a', 'b', 'c'], breakBefore: [false, false, false] } },
      { first: 4, last: 6, text: { lines: ['d', 'e', 'f'], breakBefore: [false, false, true] } },
    ]);
  });

  it('reads starts as the poem’s own line numbers, and starts sections on whole lines', () => {
    const halves = parseText('a | a2\nb | b2\nc | c2');
    const ls = labels(halves.lines.length, { continues: halves.continues, firstLine: 390 });
    expect(parseStarts('391, 392', ls)).toEqual([1, 3, 5]);
    expect(parseStarts('393', ls)).toBe('The text has lines 390-392.');
    expect(split(halves, [1, 3], 390).map((s) => [s.first, s.last, s.text.lines, s.text.continues])).toEqual([
      [390, 390, ['a', 'a2'], [false, true]],
      [391, 392, ['b', 'b2', 'c', 'c2'], [false, true, false, true]],
    ]);
  });

  it('titles sections with their line numbers', () => {
    expect(sectionTitle('Inferno II', 1, 42)).toBe('Inferno II, lines 1-42');
    expect(sectionTitle('Inferno II', 142, 142)).toBe('Inferno II, line 142');
  });

  it('moves the file’s starts to match readings that add or replace lines', () => {
    const other = parseText('a\nb\nb2\nc\n\nD\ne\n\nf');
    const accepted = diffLines(text, other).map((hunk) => ({ version: 'b', hunk, text: other }));
    const chosen = compose(text, accepted);
    expect(chosen.lines).toEqual(['a', 'b', 'b2', 'c', 'D', 'e', 'f']);
    // line 3 ("c") is now line 4; line 4 ("d") was replaced by "D", now line 5
    expect(mapStarts([1, 3, 4], chosen)).toEqual([1, 4, 5]);
  });
});

describe('sections with an epigraph', () => {
  const ls = labels(6, { firstLine: -2 });

  it('reads starts below 1 and refuses line 0', () => {
    expect(parseStarts('-2, 1, 3', ls)).toEqual([1, 3, 5]);
    expect(parseStarts('−1', ls)).toEqual([1, 2]);
    expect(parseStarts('0', ls)).toBe('There’s no line 0: line -1 comes just before line 1.');
    expect(parseStarts('-3', ls)).toBe('The text has lines -2 to 4.');
  });

  it('titles the sections with their line numbers', () => {
    const text = parseText('a\nb\nc\nd\ne\nf');
    const [epigraph, rest] = split(text, [1, 3], -2);
    expect([epigraph.first, epigraph.last, rest.first, rest.last]).toEqual([-2, -1, 1, 4]);
    expect(sectionTitle('Lycidas', epigraph.first, epigraph.last)).toBe('Lycidas, lines -2 to -1');
  });
});
