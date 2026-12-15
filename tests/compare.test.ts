import { describe, expect, it } from 'vitest';
import { applySuggestion, compose, conflicts, flagsForHunk, wordDiff } from '../src/compare';
import { parseText } from '../src/parse';
import { diffLines, parseVersion, type VersionFlag } from '../src/versions';

const base = parseText('one\ntwo\n\nthree\nfour');
const other = parseText('one\ntoo\n\nthree\nthree and a half\nfour\nfive');

describe('compose', () => {
  const hunks = diffLines(base, other);

  it('finds the hunks used below', () => {
    expect(hunks).toEqual([
      { baseStart: 1, baseEnd: 2, otherStart: 1, otherEnd: 2 },
      { baseStart: 3, baseEnd: 3, otherStart: 3, otherEnd: 4 },
      { baseStart: 4, baseEnd: 4, otherStart: 5, otherEnd: 6 },
    ]);
  });

  it('returns the base when nothing is accepted', () => {
    expect(compose(base, [])).toEqual({ ...base, fromBase: [0, 1, 2, 3] });
  });

  it('puts accepted variants in, in any order', () => {
    const accepted = [2, 0, 1].map((i) => ({ version: 'b', hunk: hunks[i], text: other }));
    const out = compose(base, accepted);
    expect(out.lines).toEqual(other.lines);
    expect(out.breakBefore).toEqual(other.breakBefore);
    expect(out.fromBase).toEqual([0, undefined, 2, 4]);
  });

  it('skips a variant that conflicts with an earlier one', () => {
    const third = parseText('one\n2\n\nthree\nfour');
    const [h3] = diffLines(base, third);
    expect(conflicts(h3, hunks[0])).toBe(true);
    expect(conflicts(hunks[0], hunks[1])).toBe(false);
    const out = compose(base, [
      { version: 'b', hunk: hunks[0], text: other },
      { version: 'c', hunk: h3, text: third },
    ]);
    expect(out.lines).toEqual(['one', 'too', 'three', 'four']);
  });

  it('applies a suggested correction to a kept base line', () => {
    const out = compose(base, []);
    applySuggestion(out, { version: 'a', line: 4, quote: 'four', suggest: 'IV', kind: 'editorial', note: '' });
    expect(out.lines[3]).toBe('IV');
  });
});

describe('flagsForHunk', () => {
  const flag = (version: string, line: number): VersionFlag => ({ version, line, quote: 'x', kind: 'uncertain', note: '' });
  const [changed, inserted] = diffLines(base, other);

  it('matches flags on either version within the hunk', () => {
    const flags = [flag('b', 2), flag('a', 2), flag('b', 1), flag('c', 2)];
    expect(flagsForHunk(changed, flags, 'a', 'b')).toEqual([flags[0], flags[1]]);
  });

  it('matches a flag beside a line only one version has', () => {
    expect(flagsForHunk(inserted, [flag('a', 3)], 'a', 'b')).toHaveLength(1);
    expect(flagsForHunk(inserted, [flag('a', 2)], 'a', 'b')).toHaveLength(0);
  });
});

describe('wordDiff', () => {
  it('marks only the words that differ', () => {
    expect(wordDiff('Where Alph, the sacred river, ran', 'Where Alph, tbe sacred river ran')).toEqual([
      [
        { text: 'Where Alph, ', changed: false },
        { text: 'the', changed: true },
        { text: ' sacred river', changed: false },
        { text: ',', changed: true },
        { text: ' ran', changed: false },
      ],
      [
        { text: 'Where Alph, ', changed: false },
        { text: 'tbe', changed: true },
        { text: ' sacred river ran', changed: false },
      ],
    ]);
  });

  it('marks a changed phrase as one run', () => {
    const [, b] = wordDiff('a stately pleasure dome', 'a grand old dome');
    expect(b).toEqual([
      { text: 'a ', changed: false },
      { text: 'grand old', changed: true },
      { text: ' dome', changed: false },
    ]);
  });
});

describe('bars in versions', () => {
  const divided = parseVersion('Sing, goddess, the wrath | of Achilles,\nthe ruinous wrath | that brought woes');
  const whole = parseVersion('Sing, goddess, the wrath of Achilles,\nthat ruinous wrath that brought woes');

  it('keeps a divided line as one line, bar and all', () => {
    expect(divided.lines).toEqual(['Sing, goddess, the wrath | of Achilles,', 'the ruinous wrath | that brought woes']);
    expect(divided.continues).toBeUndefined();
    expect(parseVersion('a |  b | c\n\nd').lines).toEqual(['a | b | c', 'd']);
  });

  it('ignores bars when comparing lines', () => {
    expect(diffLines(divided, whole)).toEqual([{ baseStart: 1, baseEnd: 2, otherStart: 1, otherEnd: 2 }]);
  });

  it('does not mark a bar as a changed word', () => {
    const [a, b] = wordDiff(divided.lines[1], whole.lines[1]);
    expect(a).toEqual([
      { text: 'the', changed: true },
      { text: ' ruinous wrath | that brought woes', changed: false },
    ]);
    expect(b).toEqual([
      { text: 'that', changed: true },
      { text: ' ruinous wrath that brought woes', changed: false },
    ]);
  });

  it('keeps the base version’s bars in the chosen text', () => {
    const [h] = diffLines(whole, divided);
    const out = compose(divided, [{ version: 'b', hunk: diffLines(divided, whole)[0], text: whole }]);
    expect(h.baseStart).toBe(1);
    expect(out.lines).toEqual(['Sing, goddess, the wrath | of Achilles,', 'that ruinous wrath that brought woes']);
  });

  it('applies a suggestion across a bar by taking that line’s bars out', () => {
    const text = compose(divided, []);
    const flag = (quote: string): VersionFlag => ({ version: 'a', line: 2, quote, suggest: 'X', kind: 'uncertain', note: '' });
    applySuggestion(text, flag('ruinous'));
    expect(text.lines[1]).toBe('the X wrath | that brought woes');
    applySuggestion(text, flag('wrath that'));
    expect(text.lines[1]).toBe('the X X brought woes');
  });
});
