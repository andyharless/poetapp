import { deletePoem, getAttempts, getGroup, getLineStats, getPoem, listFolders, listGroups, listPoems, savePoem } from '../db';
import { firstLineOf, groupable, poemLabels, sectionLabels, sectionsOf } from '../groups';
import { hasParts, linesText, poemLineCount } from '../numbering';
import { newId, today, type Poem } from '../model';
import { h, mount } from '../dom';
import { lastRunMisses, recentlyMissed, streakText } from '../session';
import { pairAsHalves } from './group';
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
  const all = await listPoems();
  const sections = group ? sectionsOf(group.id, all) : [];
  // another poem by the same author that isn't in a group could be a section beside this one
  const canGroup = !group && groupable(poem, all, new Set((await listGroups()).map((g) => g.id))).length > 1;
  const place = sections.findIndex((p) => p.id === id);
  const labels = group ? sectionLabels(sections, group.firstLine)[place] : poemLabels(poem);
  const poemLines = poemLineCount(poem.lines.length, poem.continues);
  const halves = hasParts(poem.continues);
  const allStats = await getLineStats(id);
  const stats = new Map(allStats.map((s) => [s.lineIndex, s]));
  const recent = new Set(recentlyMissed(poem, allStats));
  const runMisses = lastRunMisses(poem, await getAttempts(id));
  // The last-try set differs from the run-through set once missed-line drills have been done.
  const showRecent = recent.size > 0 && (recent.size !== runMisses.length || runMisses.some((i) => !recent.has(i)));
  const plural = (n: number) => `${n} line${n === 1 ? '' : 's'}`;
  const practiceButton = (mode: string, label: string) =>
    h('div', { class: 'row', style: 'margin-bottom:8px' }, h('a', { class: 'btn big', href: `#/practice/${id}/${mode}` }, label));

  // Line numbers from the poem, every fifth; a later part of a line is indented under it, with no number.
  const lines = poem.lines.flatMap((line, i) => {
    const st = stats.get(i);
    const count = st && st.testCount > 0 ? `${st.missCount}/${st.testCount}` : '';
    const { n, part } = labels[i];
    const cls = ['poem-line', recent.has(i) && 'recent', part > 0 && 'part'].filter(Boolean).join(' ');
    return [
      poem.breakBefore[i] && h('div', { class: 'stanza-gap' }),
      h(
        'div',
        { class: cls },
        h('span', { class: 'num' }, part === 0 && (n % 5 === 0 || i === 0) ? String(n) : ''),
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
              const copy: Poem = { ...rest, id: newId(), title: `${poem.title} (copy)`, createdAt: today() };
              // a section's copy keeps the numbers it has in the whole poem
              if (labels[0] && labels[0].n !== firstLineOf(copy)) copy.firstLine = labels[0].n;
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
        ? `Last tested ${poem.lastTested} · ${poem.lastFirstPassMisses} of ${poem.lines.length} ${halves ? 'practice ' : ''}lines missed on first run-through`
        : `Never tested · ${linesText(poemLines, poem.lines.length)}`,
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
      canGroup && h('a', { class: 'btn', href: `#/makegroup/${id}` }, 'Make group'),
      !group && poem.lines.length > 1 && h('a', { class: 'btn', href: `#/sections/${id}` }, 'Make sections'),
      // for lines divided by hand into halves, one per line, before bars existed
      !group && !halves && poem.lines.length > 1 && h('button', { onclick: async () => (await pairAsHalves(undefined, [poem])) && void detailScreen(root, id) }, 'Pair lines as halves'),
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
