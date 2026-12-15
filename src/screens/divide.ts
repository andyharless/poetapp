import { divideText, type Division } from '../divide';
import { h } from '../dom';

// Buttons under a Text box that suggest where to divide prose into lines and long lines into halves
// (src/divide.ts). Selected lines only, if some are selected; the result can be edited or undone. `changed`
// is told how line numbers moved: the new number of what was line n, counting non-blank lines.
export function divideTools(text: HTMLTextAreaElement, changed: (renumber: (n: number) => number) => void = () => {}): HTMLElement {
  const saved = Number(localStorage.getItem('proseLength'));
  const length = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', class: 'narrow', 'aria-label': 'Characters per line' });
  length.value = String(saved >= 20 && saved <= 200 ? saved : 50);
  const note = h('div', { class: 'muted' });
  let before: string | undefined;
  let moved: number[] = [];
  const undo = h('button', { hidden: true, onclick: () => {
    if (before === undefined) return;
    text.value = before;
    before = undefined;
    undo.hidden = true;
    note.textContent = '';
    const back = new Map(moved.map((to, i) => [to, i + 1]));
    changed((n) => back.get(n) ?? n);
  } }, 'Undo');
  text.addEventListener('input', () => {
    before = undefined;
    undo.hidden = true;
  });

  const run = (how: Division) => {
    const target = Math.min(200, Math.max(20, Number(length.value) || 50));
    length.value = String(target);
    localStorage.setItem('proseLength', String(target));
    const range: [number, number] = [text.selectionStart, text.selectionEnd];
    const r = divideText(text.value, how, { target, range });
    if (r.divided === 0) {
      note.textContent = how === 'prose' ? `No lines longer than about ${Math.round(target * 1.5)} characters to divide.` : 'No lines to halve.';
      return;
    }
    before = text.value;
    moved = r.moved;
    text.value = r.text;
    undo.hidden = false;
    const n = `${r.divided} line${r.divided === 1 ? '' : 's'}`;
    note.textContent = how === 'prose' ? `Divided ${n}. Change the breaks in the text as you like.` : `Halved ${n}. Move the | in the text as you like.`;
    changed((n) => r.moved[n - 1] ?? n);
  };

  return h(
    'div',
    { class: 'divide' },
    h('div', { class: 'row' },
      h('button', { onclick: () => run('prose') }, 'Divide prose'),
      h('span', { class: 'muted' }, 'to about'),
      length,
      h('span', { class: 'muted' }, 'characters'),
    ),
    h('div', { class: 'row' }, h('button', { onclick: () => run('halves') }, 'Halve lines'), undo),
    h('div', { class: 'muted' }, 'Select lines first to divide only those.'),
    note,
  );
}
