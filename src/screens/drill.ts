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
  number: (line: number) => string; // a line's number, such as "23" or "23b", in the list of misses
  // Saved as soon as the first pass ends, since the review that follows doesn't change the results.
  save: (s: Session) => Promise<void>;
  // When you quit partway through the first pass: what could be kept, if anything, and how to keep it.
  stopEarly?: (s: Session) => { offer: string; save: () => Promise<void> } | undefined;
}

export function drill(root: HTMLElement, o: DrillOptions) {
  let session: Session = createSession(o.asked);
  let revealed = false;
  let saved = false;
  // the offer to keep part of the run, while you're deciding whether to stop
  let stopping: { offer: string; save: () => Promise<void> } | undefined;
  let busy = false;

  // Only the first pass counts, so the results are saved the moment it ends, before any review. Quitting
  // the review then keeps them.
  const finish = async () => {
    if (saved) return;
    saved = true;
    await o.save(session);
    render();
  };

  const mark = (correct: boolean) => {
    session = answer(session, correct);
    revealed = false;
    if (session.phase !== 'first') void finish();
    render();
  };

  const quit = () => {
    const offer = session.phase === 'first' ? o.stopEarly?.(session) : undefined;
    if (!offer) return void (location.hash = o.back);
    stopping = offer;
    render();
  };

  const keepGoing = () => {
    stopping = undefined;
    render();
  };

  const saveAndStop = async () => {
    if (!stopping || busy) return;
    busy = true;
    render();
    await stopping.save();
    location.hash = o.back;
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
    if (stopping) {
      if (key !== 'Escape') return;
      keepGoing();
    } else if (key === 'Escape') quit();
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
    const back = session.phase === 'done' ? h('a', { class: 'btn', href: o.back }, 'Done') : h('button', { onclick: quit }, 'Quit');
    const asked = session.lines.length;

    if (stopping) {
      mount(
        root,
        h('div', { class: 'row spread' }, h('h1', {}, o.heading)),
        h('h2', {}, 'Stop here?'),
        h('p', {}, stopping.offer),
        h(
          'div',
          { class: 'row' },
          h('button', { class: 'primary big', disabled: busy, onclick: () => void saveAndStop() }, busy ? 'Saving…' : 'Save and stop'),
        ),
        h(
          'div',
          { class: 'row', style: 'align-items:stretch' },
          h('button', { class: 'big choice', disabled: busy, onclick: keepGoing }, 'Keep going'),
          h('button', { class: 'big choice', disabled: busy, onclick: () => void (location.hash = o.back) }, 'Stop without saving'),
        ),
        isTouchDevice() ? null : h('div', { class: 'muted key-hint' }, 'Esc keeps going'),
      );
      return;
    }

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
      reviewing && saved ? h('div', { class: 'muted', style: 'text-align:center' }, 'Your results are saved, so you can quit the review any time.') : null,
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
