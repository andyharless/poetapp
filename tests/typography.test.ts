import { describe, expect, it } from 'vitest';
import { plainTypography, typographyCounts } from '../src/typography';

describe('plainTypography', () => {
  it('makes quotes, spaces and ellipses plain and keeps accented letters', () => {
    expect(plainTypography('ch’i’ fui, «Enëa» …')).toBe(`ch'i' fui, "Enëa" ...`);
    expect(plainTypography('Enëa')).toBe('Enëa');
    expect(plainTypography('soft­hyﬁ')).toBe('softhyfi');
  });

  it('counts what it would replace', () => {
    expect(typographyCounts('l’animo “x”’')).toEqual(
      new Map([
        ['curly and other apostrophes and single quotes', 2],
        ['curly double quotes and guillemets', 2],
      ]),
    );
  });
});
