// Suggested divisions, for the owner to adjust: prose cut into lines of about a given length, and long lines
// of verse cut into halves with a bar ("first half | second half", src/parse.ts). Cuts fall at punctuation
// where it is near enough, otherwise at a gap between words. No DOM.

// How strongly a cut after this text is preferred: the end of a sentence most, then a clause, then a comma or
// dash, then any gap between words. Closing quotes and brackets after the mark don't change it. Greek's
// question mark is ";" and its colon "·".
function weight(before: string): number {
  const end = before.replace(/["'’”)\]»]+$/u, '');
  if (/[.!?]$/u.test(end)) return 0;
  if (/[;:··]$/u.test(end)) return 1;
  if (/[,—–-]$/u.test(end)) return 2;
  return 3;
}

interface Gap {
  at: number; // index of the space
  weight: number;
}

function gaps(line: string): Gap[] {
  const out: Gap[] = [];
  for (const m of line.matchAll(/ +/g)) {
    if (m.index === 0 || m.index + m[0].length >= line.length) continue;
    out.push({ at: m.index, weight: weight(line.slice(0, m.index)) });
  }
  return out;
}

const cut = (line: string, at: number): [string, string] => [line.slice(0, at).trim(), line.slice(at).trim()];

// A line of prose cut into lines of about `target` characters. A line no longer than half again the target
// is left whole.
export function divideProse(line: string, target = 50): string[] {
  const out: string[] = [];
  let rest = line.trim().replace(/\s+/g, ' ');
  const penalty = [0, 0.15, 0.35, 0.8];
  while (rest.length > target * 1.5) {
    let best: Gap | undefined;
    let bestScore = Infinity;
    for (const g of gaps(rest)) {
      if (g.at < target * 0.5 || g.at > target * 1.6) continue;
      const score = penalty[g.weight] + Math.abs(g.at - target) / target;
      if (score < bestScore) [best, bestScore] = [g, score];
    }
    if (!best) {
      // one very long word or none near the target: cut at the first gap after it, if any
      best = gaps(rest).find((g) => g.at >= target * 0.5);
      if (!best) break;
    }
    const [head, tail] = cut(rest, best.at);
    out.push(head);
    rest = tail;
  }
  out.push(rest);
  return out;
}

// A line cut in two with a bar, at the punctuation or gap between words nearest its middle. Punctuation wins
// over a plain gap a little nearer the middle. A line with one word, or already divided, is left as it is.
export function halveLine(line: string): string {
  const text = line.trim().replace(/\s+/g, ' ');
  if (text.includes('|')) return text;
  const mid = text.length / 2;
  const penalty = [0, 0.04, 0.06, 0.12];
  let best: Gap | undefined;
  let bestScore = Infinity;
  for (const g of gaps(text)) {
    const score = penalty[g.weight] + Math.abs(g.at - mid) / text.length;
    if (score < bestScore) [best, bestScore] = [g, score];
  }
  if (!best) return text;
  const [a, b] = cut(text, best.at);
  return `${a} | ${b}`;
}

export type Division = 'prose' | 'halves';

// The text as typed in the Text box, with lines divided. Without a range, prose cuts every line longer than
// half again the target and halves divides every line; with a range (character offsets, as a textarea's
// selection gives them), only the lines it touches are divided. Blank lines and lines already divided with a
// bar are left alone. Returns the new text, how many lines were divided, and where each line now starts:
// `moved[n - 1]` is the new number of what was line n, counting non-blank lines from 1.
export function divideText(
  text: string,
  how: Division,
  { target = 50, range }: { target?: number; range?: [number, number] } = {},
): { text: string; divided: number; moved: number[] } {
  const lines = text.split(/\r\n|\r|\n/);
  let offset = 0;
  let divided = 0;
  const moved: number[] = [];
  let count = 0;
  const out = lines.map((raw) => {
    const line = divideOne(raw);
    if (raw.trim()) {
      moved.push(count + 1);
      count += line.split('\n').length;
    }
    return line;
  });
  return { text: out.join('\n'), divided, moved };

  function divideOne(line: string): string {
    const start = offset;
    offset += line.length + 1;
    const chosen = !range || range[0] === range[1] || (start + line.length > range[0] && start < range[1]);
    if (!chosen || !line.trim() || line.includes('|')) return line;
    const next = how === 'prose' ? divideProse(line, target).join('\n') : halveLine(line);
    if (next !== line.trim()) divided++;
    return next === line.trim() ? line : next;
  }
}
