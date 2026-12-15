import { describe, expect, it } from 'vitest';
import { formatText, parseText, wholeLines } from '../src/parse';

describe('parseText', () => {
  it('splits lines and marks stanza breaks', () => {
    const r = parseText('a\nb\n\nc\n\n\nd');
    expect(r.lines).toEqual(['a', 'b', 'c', 'd']);
    expect(r.breakBefore).toEqual([false, false, true, true]);
  });

  it('ignores leading/trailing blanks, whitespace and CRLF', () => {
    const r = parseText('\n\n  one  \r\ntwo\r\n\r\n');
    expect(r.lines).toEqual(['one', 'two']);
    expect(r.breakBefore).toEqual([false, false]);
  });

  it('strips a BOM and keeps Greek and RTL text intact', () => {
    const r = parseText('\uFEFFμῆνιν ἄειδε θεὰ\nשלום עולם');
    expect(r.lines).toEqual(['μῆνιν ἄειδε θεὰ', 'שלום עולם']);
  });

  it('returns nothing for empty input', () => {
    expect(parseText('  \n\n').lines).toEqual([]);
  });
});

describe('formatText', () => {
  it('round-trips through parseText', () => {
    const r = parseText('a\nb\n\nc\n\n\nd');
    expect(formatText(r)).toBe('a\nb\n\nc\n\nd');
    expect(parseText(formatText(r))).toEqual(r);
  });
});

describe('divided lines', () => {
  it('reads a bar as a division of one line into parts', () => {
    const r = parseText('μῆνιν ἄειδε θεὰ | Πηληϊάδεω Ἀχιλῆος\nοὐλομένην\n\na|b|c');
    expect(r.lines).toEqual(['μῆνιν ἄειδε θεὰ', 'Πηληϊάδεω Ἀχιλῆος', 'οὐλομένην', 'a', 'b', 'c']);
    expect(r.continues).toEqual([false, true, false, false, true, true]);
    expect(r.breakBefore).toEqual([false, false, false, true, false, false]);
  });

  it('leaves out the marks when no line is divided, and skips empty parts', () => {
    expect(parseText('a\nb').continues).toBeUndefined();
    const r = parseText('a |\n| b\n|');
    expect(r.lines).toEqual(['a', 'b']);
    expect(r.continues).toBeUndefined();
  });

  it('writes the parts back on one line', () => {
    const t = 'a | b\nc\n\nd | e | f';
    expect(formatText(parseText(t))).toBe(t);
  });
});

describe('wholeLines', () => {
  it('joins each line’s parts with bars and keeps stanza breaks', () => {
    const t = wholeLines(parseText('a | b\nc\n\nd|e|f'));
    expect(t).toEqual({ lines: ['a | b', 'c', 'd | e | f'], breakBefore: [false, false, true] });
    expect(formatText(t)).toBe('a | b\nc\n\nd | e | f');
  });
});
