import { describe, expect, it } from 'vitest';
import { compose } from '../src/compare';
import { parseText } from '../src/parse';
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
