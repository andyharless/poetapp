import { h, isTouchDevice, mount } from '../dom';
import { answer, createSession, currentLine, type Session } from '../session';

// The practice screen itself, shared by a poem's practice and a group's drills: asks `asked` lines of a
// text one at a time, each after its cue, then reviews the misses until each is right.
export interface DrillOptions {
  heading: string; // shown at the top
  lines: string[];
  breakBefore: boolean[];
  asked: number[];
  back: string; // where Quit and Done go
  what: (n: number) => string; // "lines", "previously missed lines"…
  banner: (line: number, s: Session) => string; // during the first pass
  // What comes before a line's cue lines: the title, or the end of the previous section, dimmed.
  lead: (line: number) => { title?: string; previous?: string[] };
  cue: (line: number) => number[]; // the lines shown as its cue
  number: (line: number) => number; // a line's number, from 1, in the list of misses
  save: (s: Session) => Promise<void>;
}

export function drill(root: HTMLElement, o: DrillOptions) {
  let session: Session = createSession(o.asked);
  let revealed = false;
  let saved = false;

  const finish = async () => {
    if (saved) return;
    saved = true;
    await o.save(session);
    render();
  };

  const mark = (correct: boolean) => {
    session = answer(session, correct);
    revealed = false;
    if (session.phase === 'done') void finish();
    render();
  };

  const reveal = () => {
    revealed = true;
    render();
  };

  // Keyboard shortcuts for computers: Space or Enter reveals, → or G is Got it,
  // ← or M is Missed, Esc leaves.
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    // let a focused button or link handle its own keys
    if ((e.target as Element | null)?.closest?.('button, a, input, textarea, select')) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === 'Escape') location.hash = o.back;
    else if (session.phase === 'done') return;
    else if (!revealed && (key === ' ' || key === 'Enter')) reveal();
    else if (revealed && (key === 'ArrowRight' || key === 'g')) mark(true);
    else if (revealed && (key === 'ArrowLeft' || key === 'm')) mark(false);
    else return;
    e.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', () => document.removeEventListener('keydown', onKey), { once: true });
  const keyHint = isTouchDevice()
    ? null
    : h('div', { class: 'muted key-hint' }, 'Keys: Space reveal · ← Missed · → Got it · Esc quit');

  const render = () => {
    const back = h('a', { class: 'btn', href: o.back }, session.phase === 'done' ? 'Done' : 'Quit');
    const asked = session.lines.length;

    if (session.phase === 'done') {
      const missed = session.firstPassMisses;
      mount(
        root,
        h('div', { class: 'row spread' }, h('h1', {}, o.heading), back),
        h('h2', {}, saved ? 'Finished' : 'Saving…'),
        h(
          'p',
          {},
          missed.length === 0
            ? `Perfect: all ${asked} ${o.what(asked)} remembered on the first try.`
            : `${missed.length} of ${asked} ${o.what(asked)} missed on the first try:`,
        ),
        ...missed.map((i) => h('div', { class: 'poem-line', dir: 'auto' }, `${o.number(i)}. ${o.lines[i]}`)),
      );
      return;
    }

    const line = currentLine(session)!;
    const reviewing = session.phase === 'review';
    const pct = reviewing
      ? 100 * (1 - session.queue.length / session.firstPassMisses.length)
      : (100 * session.pos) / asked;
    const cues = o.cue(line);
    const lead = o.lead(line);

    mount(
      root,
      h('div', { class: 'row spread' }, h('div', { class: 'muted' }, o.heading), back),
      h('div', { class: 'progress' }, h('div', { style: `width:${pct}%` })),
      h(
        'div',
        { class: 'banner' },
        reviewing ? `Review: ${session.queue.length} line${session.queue.length === 1 ? '' : 's'} to go` : o.banner(line, session),
      ),
      lead.title ? h('div', { class: 'cue' }, lead.title) : null,
      // the end of the previous section, dimmed, then a gap for the section break
      ...(lead.previous ?? []).map((t) => h('div', { class: 'cue previous', dir: 'auto' }, t)),
      lead.previous?.length ? h('div', { class: 'cue-gap' }) : null,
      ...cues.flatMap((c, k) => [
        k > 0 && o.breakBefore[c] && h('div', { class: 'cue-gap' }),
        h('div', { class: 'cue', dir: 'auto' }, o.lines[c]),
      ]),
      cues.length > 0 && o.breakBefore[line] ? h('div', { class: 'cue-gap' }) : null,
      h('div', { class: revealed ? 'target revealed' : 'target', dir: 'auto' }, revealed ? o.lines[line] : '?'),
      revealed
        ? h(
            'div',
            { class: 'row' },
            h('button', { class: 'bad big', onclick: () => mark(false) }, 'Missed'),
            h('button', { class: 'good big', onclick: () => mark(true) }, 'Got it'),
          )
        : h('div', { class: 'row' }, h('button', { class: 'primary big', onclick: reveal }, 'Reveal')),
      keyHint,
    );
  };

  render();
}
