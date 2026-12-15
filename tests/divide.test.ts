import { describe, expect, it } from 'vitest';
import { divideProse, divideText, halveLine } from '../src/divide';

const GETTYSBURG =
  'Four score and seven years ago our fathers brought forth on this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal.';

describe('divideProse', () => {
  it('cuts at punctuation near the target length', () => {
    expect(divideProse(GETTYSBURG)).toEqual([
      'Four score and seven years ago our fathers brought',
      'forth on this continent, a new nation, conceived in Liberty,',
      'and dedicated to the proposition that all men are created equal.',
    ]);
  });

  it('prefers the end of a sentence to a comma', () => {
    expect(divideProse('We are met here, all of us. Now we are engaged in a great civil war, testing whether', 30)).toEqual([
      'We are met here, all of us.',
      'Now we are engaged in a great civil war,',
      'testing whether',
    ]);
  });

  it('leaves a short line whole', () => {
    expect(divideProse('  A short line of prose.  ')).toEqual(['A short line of prose.']);
  });

  it('copes with a word longer than the target', () => {
    expect(divideProse('a ' + 'x'.repeat(120) + ' b c', 20)).toEqual(['a ' + 'x'.repeat(120), 'b c']);
  });
});

describe('halveLine', () => {
  it('cuts at the gap nearest the middle', () => {
    expect(halveLine('μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος')).toBe('μῆνιν ἄειδε θεὰ | Πηληϊάδεω Ἀχιλῆος');
  });

  it('prefers punctuation a little off the middle', () => {
    expect(halveLine('Sing, O goddess, the anger of Achilles son of Peleus, that brought countless ills upon the Achaeans.')).toBe(
      'Sing, O goddess, the anger of Achilles son of Peleus, | that brought countless ills upon the Achaeans.',
    );
  });

  it('leaves a single word or a divided line alone', () => {
    expect(halveLine('Achilles')).toBe('Achilles');
    expect(halveLine('first | second half')).toBe('first | second half');
  });
});

describe('divideText', () => {
  const text = `${GETTYSBURG}\n\nShort.\nA line | already divided`;

  it('divides long prose lines and says where lines moved', () => {
    const r = divideText(text, 'prose');
    expect(r.divided).toBe(1);
    expect(r.text.split('\n')).toHaveLength(6);
    expect(r.text.split('\n').slice(3)).toEqual(['', 'Short.', 'A line | already divided']);
    expect(r.moved).toEqual([1, 4, 5]);
  });

  it('halves every line not already divided', () => {
    const r = divideText('one two three\n\nfour five | six', 'halves');
    expect(r).toEqual({ text: 'one two | three\n\nfour five | six', divided: 1, moved: [1, 2] });
  });

  it('divides only the selected lines', () => {
    const t = 'alpha beta\ngamma delta\nepsilon zeta';
    const at = t.indexOf('gamma');
    expect(divideText(t, 'halves', { range: [at + 2, at + 4] }).text).toBe('alpha beta\ngamma | delta\nepsilon zeta');
    // a selection starting at the end of a line leaves that line out
    expect(divideText(t, 'halves', { range: [at - 1, at + 3] }).text).toBe('alpha beta\ngamma | delta\nepsilon zeta');
    expect(divideText(t, 'halves', { range: [0, t.length] }).divided).toBe(3);
  });
});
