import { deletePoem, getAttempts, getGroup, getLineStats, getPoem, listFolders, listPoems, savePoem } from '../db';
import { lineRanges, parseSectionTitle, sectionsOf } from '../groups';
import { newId, today } from '../model';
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
  // a section of a group: where it is among the others
  const group = poem.groupId ? await getGroup(poem.groupId) : undefined;
  const sections = group ? sectionsOf(group.id, await listPoems()) : [];
  const place = sections.findIndex((p) => p.id === id);
  const range = group ? lineRanges(sections)[place] : undefined;
  const allStats = await getLineStats(id);
  const stats = new Map(allStats.map((s) => [s.lineIndex, s]));
  const recent = new Set(recentlyMissed(poem, allStats));
  const runMisses = lastRunMisses(poem, await getAttempts(id));
  // The last-try set differs from the run-through set once missed-line drills have been done.
  const showRecent = recent.size > 0 && (recent.size !== runMisses.length || runMisses.some((i) => !recent.has(i)));
  const plural = (n: number) => `${n} line${n === 1 ? '' : 's'}`;
  const practiceButton = (mode: string, label: string) =>
    h('div', { class: 'row', style: 'margin-bottom:8px' }, h('a', { class: 'btn big', href: `#/practice/${id}/${mode}` }, label));

  // Line numbers, every fifth; a section counts on from the poem it was split from.
  const firstLine = range?.first ?? poem.provenance?.section?.first ?? 1;
  const lines = poem.lines.flatMap((line, i) => {
    const st = stats.get(i);
    const count = st && st.testCount > 0 ? `${st.missCount}/${st.testCount}` : '';
    const n = firstLine + i;
    return [
      poem.breakBefore[i] && h('div', { class: 'stanza-gap' }),
      h(
        'div',
        { class: recent.has(i) ? 'poem-line recent' : 'poem-line' },
        h('span', { class: 'num' }, n % 5 === 0 || i === 0 ? String(n) : ''),
        h('span', { class: 'text', dir: 'auto' }, line),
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
      h(
        'div',
        { class: 'row', style: 'margin:0' },
        h(
          'button',
          {
            onclick: async () => {
              // A copy to edit, such as to make a section of the poem; practice records aren't copied.
              const { lastTested: _t, lastFirstPassMisses: _m, lastPassed: _p, passStreak: _s, groupId: _g, groupOrder: _o, ...rest } = poem;
              const copy = { ...rest, id: newId(), title: `${poem.title} (copy)`, createdAt: today() };
              await savePoem(copy);
              location.hash = `#/edit/${copy.id}`;
            },
          },
          'Duplicate',
        ),
        h('a', { class: 'btn', href: `#/edit/${id}` }, 'Edit'),
      ),
    ),
    group
      ? h(
          'div',
          { class: 'row section-nav' },
          h('a', { href: `#/group/${group.id}` }, `${group.title}: section ${place + 1} of ${sections.length}`),
          place > 0 && h('a', { href: `#/poem/${sections[place - 1].id}` }, '‹ Previous'),
          place < sections.length - 1 && h('a', { href: `#/poem/${sections[place + 1].id}` }, 'Next ›'),
        )
      : null,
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
      h('a', { class: 'btn primary big', href: `#/practice/${id}` }, group ? 'Practice this section' : 'Practice whole poem'),
    ),
    runMisses.length > 0
      ? practiceButton('run', `Practice ${plural(runMisses.length)} missed on last run-through`)
      : null,
    showRecent ? practiceButton('missed', `Practice ${plural(recent.size)} missed when last tried`) : null,
    h('h2', { style: 'margin-top:24px' }, 'Lines (misses / tests)'),
    recent.size > 0 ? h('div', { class: 'muted legend' }, 'Marked lines were missed when last tried.') : null,
    ...lines,
    poem.provenance && !group?.provenance ? provenanceView(poem.provenance) : null,
    h(
      'div',
      { class: 'row', style: 'margin-top:32px' },
      // a poem that looks like one section of a longer one can be grouped with the others
      !group && (poem.provenance?.section || parseSectionTitle(poem.title)) && h('a', { class: 'btn', href: `#/makegroup/${id}` }, 'Make group'),
      !group && poem.lines.length > 1 && h('a', { class: 'btn', href: `#/sections/${id}` }, 'Make sections'),
      h(
        'button',
        {
          class: 'danger',
          onclick: async () => {
            const what = group ? 'this section and its history? Later sections are renumbered.' : `“${poem.title}” and its history?`;
            if (confirm(`Delete ${what}`)) {
              await deletePoem(id);
              location.hash = group && sections.length > 1 ? `#/group/${group.id}` : '#/';
            }
          },
        },
        group ? 'Delete section' : 'Delete poem',
      ),
    ),
  );
}
