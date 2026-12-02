import { deletePoem, getAttempts, getLineStats, getPoem, listFolders } from '../db';
import { h, mount } from '../dom';
import { lastRunMisses, recentlyMissed, streakText } from '../session';
import { provenanceView } from './sources';

export async function detailScreen(root: HTMLElement, id: string) {
  const poem = await getPoem(id);
  if (!poem) {
    location.hash = '#/';
    return;
  }
  const folderName = (await listFolders()).find((f) => f.id === poem.folderId)?.name;
  const allStats = await getLineStats(id);
  const stats = new Map(allStats.map((s) => [s.lineIndex, s]));
  const recent = new Set(recentlyMissed(poem, allStats));
  const runMisses = lastRunMisses(poem, await getAttempts(id));
  // The last-try set differs from the run-through set once missed-line drills have been done.
  const showRecent = recent.size > 0 && (recent.size !== runMisses.length || runMisses.some((i) => !recent.has(i)));
  const plural = (n: number) => `${n} line${n === 1 ? '' : 's'}`;
  const practiceButton = (mode: string, label: string) =>
    h('div', { class: 'row', style: 'margin-bottom:8px' }, h('a', { class: 'btn big', href: `#/practice/${id}/${mode}` }, label));

  const lines = poem.lines.flatMap((line, i) => {
    const st = stats.get(i);
    const count = st && st.testCount > 0 ? `${st.missCount}/${st.testCount}` : '';
    return [
      poem.breakBefore[i] && h('div', { class: 'stanza-gap' }),
      h(
        'div',
        { class: recent.has(i) ? 'poem-line recent' : 'poem-line' },
        h('span', { dir: 'auto' }, line),
        h('span', { class: st && st.missCount > 0 ? 'count hot' : 'count', title: 'first-pass misses / tests' }, count),
      ),
    ];
  });

  mount(
    root,
    h(
      'div',
      { class: 'row spread' },
      h('a', { class: 'btn', href: '#/' }, '‹ Poems'),
      h('a', { class: 'btn', href: `#/edit/${id}` }, 'Edit'),
    ),
    h('h1', {}, poem.title),
    h('div', { class: 'muted' }, [poem.author, folderName && `in ${folderName}`].filter(Boolean).join(' · ')),
    h(
      'div',
      { class: 'muted' },
      poem.lastTested
        ? `Last tested ${poem.lastTested} · ${poem.lastFirstPassMisses} of ${poem.lines.length} lines missed on first run-through`
        : `Never tested · ${poem.lines.length} lines`,
    ),
    poem.lastTested
      ? h(
          'div',
          { class: 'muted' },
          poem.lastPassed
            ? `Last passed ${poem.lastPassed}${poem.passStreak ? ` · ${streakText(poem.passStreak)}` : ''}`
            : 'Never passed',
        )
      : null,
    h(
      'div',
      { class: 'row', style: 'margin:16px 0 8px' },
      h('a', { class: 'btn primary big', href: `#/practice/${id}` }, 'Practice whole poem'),
    ),
    runMisses.length > 0
      ? practiceButton('run', `Practice ${plural(runMisses.length)} missed on last run-through`)
      : null,
    showRecent ? practiceButton('missed', `Practice ${plural(recent.size)} missed when last tried`) : null,
    h('h2', { style: 'margin-top:24px' }, 'Lines (misses / tests)'),
    recent.size > 0 ? h('div', { class: 'muted legend' }, 'Marked lines were missed when last tried.') : null,
    ...lines,
    poem.provenance ? provenanceView(poem.provenance) : null,
    h(
      'div',
      { style: 'margin-top:32px' },
      h(
        'button',
        {
          class: 'danger',
          onclick: async () => {
            if (confirm(`Delete “${poem.title}” and its history?`)) {
              await deletePoem(id);
              location.hash = '#/';
            }
          },
        },
        'Delete poem',
      ),
    ),
  );
}
