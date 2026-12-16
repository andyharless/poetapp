import { deleteGroup, getGroup, getPoem, listFolders, listGroups, listPoems, mergeIntoGroup, reshapeSections, saveGroup, savePoem, saveSectionTexts, ungroup } from '../db';
import { h, mount } from '../dom';
import { byName } from '../folders';
import { baseTitle, belongsTo, combine, firstLineOf, groupable, groupStatus, lineRanges, mergeInto, nameFrom, nextSection, placeAdditions, sectionOrder, sectionsOf, statedFirstLine, unpassed, type Addition } from '../groups';
import { afterLines, hasParts, labels, linesAfter, pairHalves, poemLineCount, rangeText, readLineNumber, stored } from '../numbering';
import { describe, startsOf } from '../reshape';
import { parseStarts, sectionTitle } from '../sections';
import { newId, today, type Group, type Poem } from '../model';
import { streakText } from '../session';
import { provenanceView } from './sources';

const linesText = (first: number, last: number) => (first === last ? `Line ${first}` : `Lines ${rangeText(first, last)}`);

// A long poem's page: its sections in order, what to practice next, and the group's own buttons.
export async function groupScreen(root: HTMLElement, id: string) {
  const group = await getGroup(id);
  if (!group) {
    location.hash = '#/';
    return;
  }
  const [poems, groups] = await Promise.all([listPoems(), listGroups()]);
  const sections = sectionsOf(id, poems);
  const canAdd = sections.length > 0 && addable(group, poems, groups).length > 0;
  const ranges = lineRanges(sections, group.firstLine);
  const folderName = (await listFolders()).find((f) => f.id === group.folderId)?.name;
  const text = combine(sections);
  const total = text.lines.length; // practice lines
  const poemLines = poemLineCount(text.lines.length, text.continues);
  const next = nextSection(sections);
  const nextRange = next && ranges[sections.indexOf(next.poem)];
  const notPassed = unpassed(sections).length;

  mount(
    root,
    h(
      'div',
      { class: 'row spread' },
      h('a', { class: 'btn', href: '#/' }, '‹ Poems'),
      h('a', { class: 'btn', href: `#/group/${id}/edit` }, 'Edit'),
    ),
    h('h1', {}, group.title),
    h('div', { class: 'muted' }, [group.author, folderName && `in ${folderName}`].filter(Boolean).join(' · ')),
    h(
      'div',
      { class: 'muted' },
      `${sections.length} section${sections.length === 1 ? '' : 's'} · ${
        ranges.length && (ranges[0].first !== 1 || poemLines !== total)
          ? `${linesText(ranges[0].first, ranges.at(-1)!.last).toLowerCase()}${poemLines !== total ? `, ${total} to practice` : ''}`
          : `${total} lines`
      } · ${groupStatus(group, sections)}`,
    ),
    // the whole poem's own record, from whole-poem run-throughs
    group.lastTested
      ? h(
          'div',
          { class: 'muted' },
          `Whole poem last tested ${group.lastTested} · ${
            group.passStreak ? streakText(group.passStreak) : `${group.lastFirstPassMisses} of ${total} ${poemLines !== total ? 'practice ' : ''}lines missed`
          }`,
        )
      : null,
    group.lastPassed && !group.passStreak ? h('div', { class: 'muted' }, `Whole poem last passed ${group.lastPassed}`) : null,
    next && nextRange
      ? h(
          'div',
          { style: 'margin:16px 0 8px' },
          h(
            'div',
            { class: 'row', style: 'margin-bottom:4px' },
            h(
              'a',
              { class: 'btn primary big', href: `#/practice/${next.poem.id}` },
              `Practice ${next.poem.sectionName ?? linesText(nextRange.first, nextRange.last).toLowerCase()}`,
            ),
          ),
          h(
            'div',
            { class: 'muted' },
            next.why === 'unpassed' ? 'The first section not passed yet.' : 'The section passed longest ago.',
          ),
        )
      : null,
    sections.length > 1
      ? h(
          'div',
          { style: 'margin:8px 0' },
          h('div', { class: 'row', style: 'margin-bottom:4px' }, h('a', { class: 'btn big', href: `#/group/${id}/transitions` }, 'Practice transitions')),
          h('div', { class: 'muted' }, 'The first lines of each section, cued by the end of the one before.'),
        )
      : null,
    sections.length > 0
      ? h(
          'div',
          { style: 'margin:8px 0' },
          h('div', { class: 'row', style: 'margin-bottom:4px' }, h('a', { class: 'btn big', href: `#/group/${id}/practice` }, 'Practice whole poem')),
          h(
            'div',
            { class: 'muted' },
            notPassed === 0
              ? `All ${poemLines} lines in order. A clean run passes every section.`
              : `All ${poemLines} lines in order. ${
                  notPassed === sections.length ? 'No section has' : `${notPassed} of ${sections.length} sections ${notPassed === 1 ? 'hasn’t' : 'haven’t'}`
                } passed yet.`,
          ),
        )
      : null,
    h('h2', { style: 'margin-top:24px' }, 'Sections'),
    ...sections.map((p, i) =>
      h(
        'a',
        { class: 'card', href: `#/poem/${p.id}` },
        h(
          'div',
          { class: 'title' },
          p.sectionName ?? linesText(ranges[i].first, ranges[i].last),
          p.sectionName ? h('span', { class: 'muted', style: 'font-weight:normal' }, ` · ${linesText(ranges[i].first, ranges[i].last).toLowerCase()}`) : null,
        ),
        h('div', { class: 'muted', dir: 'auto' }, p.lines[0]),
        h(
          'div',
          { class: 'muted' },
          p.lastTested
            ? `Last tested ${p.lastTested} · ${p.passStreak ? streakText(p.passStreak) : `${p.lastFirstPassMisses} of ${p.lines.length} lines missed`}`
            : 'Never tested',
        ),
      ),
    ),
    group.provenance ? provenanceView(group.provenance) : null,
    h(
      'div',
      { class: 'row', style: 'margin-top:32px' },
      canAdd && h('a', { class: 'btn', href: `#/group/${id}/add` }, 'Add sections'),
      !sections.some((p) => hasParts(p.continues)) &&
        total > 1 &&
        h('button', { onclick: async () => (await pairAsHalves(group, sections)) && void groupScreen(root, id) }, 'Pair lines as halves'),
      h(
        'button',
        {
          onclick: async () => {
            if (!confirm(`Ungroup “${group.title}”? Its ${sections.length} sections stay, as separate poems.`)) return;
            await ungroup(id);
            location.hash = '#/';
          },
        },
        'Ungroup',
      ),
      h(
        'button',
        {
          class: 'danger',
          onclick: async () => {
            if (!confirm(`Delete “${group.title}”, all ${sections.length} sections and their history?`)) return;
            await deleteGroup(id);
            location.hash = '#/';
          },
        },
        'Delete poem',
      ),
    ),
  );
}

// Renames a group, changes its author or moves it to another folder. Its sections follow.
export async function groupEditScreen(root: HTMLElement, id: string) {
  const group = await getGroup(id);
  if (!group) {
    location.hash = '#/';
    return;
  }
  const back = `#/group/${id}`;
  const title = h('input', { type: 'text', placeholder: 'Title', autocomplete: 'off' });
  title.value = group.title;
  const author = h('input', { type: 'text', placeholder: 'Author', autocomplete: 'off' });
  author.value = group.author;
  const folders = byName(await listFolders());
  const folder = folderSelect(folders, group.folderId ?? '');
  const error = h('div', { class: 'error' });
  const sections = sectionsOf(id, await listPoems());
  const first = firstLineField(group.firstLine ?? 1);
  // the last number that read as one, while you type
  let lastValid = group.firstLine ?? 1;
  const firstNumber = () => {
    const n = first.number();
    if (typeof n === 'number') lastValid = n;
    return lastValid;
  };
  const breaks = sectionsField(combine(sections), startsOf(sections), sections.length, () => title.value.trim() || group.title, firstNumber, sections.map((p) => p.sectionName));
  for (const el of [title, first.input]) el.addEventListener('input', breaks.update);

  const save = async () => {
    if (!title.value.trim()) return void (error.textContent = 'Please enter a title.');
    const n = first.number();
    if (typeof n === 'string') return void (error.textContent = n);
    const starts = breaks.starts();
    if (typeof starts === 'string') return void (error.textContent = starts);
    const changed: Group = { ...group, title: title.value.trim(), author: author.value.trim(), folderId: folder.value || undefined, firstLine: n };
    if (n === 1) delete changed.firstLine;
    if (sections.length > 0) await reshapeSections(changed, sections, starts, breaks.names());
    else await saveGroup(changed, sections);
    location.hash = back;
  };

  mount(
    root,
    h('div', { class: 'row spread' }, h('h1', {}, 'Edit poem'), h('a', { class: 'btn', href: back }, 'Cancel')),
    h('label', {}, 'Title'),
    title,
    h('label', {}, 'Author'),
    author,
    folders.length > 0 && h('label', {}, 'Folder'),
    folders.length > 0 && folder,
    h('div', { class: 'muted' }, 'The sections’ titles, author and folder follow. To change a section’s text, open the section and tap Edit.'),
    ...first.view,
    ...breaks.view,
    error,
    h('div', { class: 'row', style: 'margin-top:16px' }, h('button', { class: 'primary big', onclick: () => void save() }, 'Save')),
  );
}

// Groups separate poems, starting from one of them, as the sections of one poem. The ones that look like
// its sections start ticked, in the app's best guess at their order, and can be moved up and down.
export async function makeGroupScreen(root: HTMLElement, poemId: string) {
  const start = await getPoem(poemId);
  if (!start) {
    location.hash = '#/';
    return;
  }
  const groupIds = new Set((await listGroups()).map((g) => g.id));
  const candidates = groupable(start, await listPoems(), groupIds);
  const base = baseTitle(start, candidates);
  const back = `#/poem/${poemId}`;

  const title = h('input', { type: 'text', placeholder: 'Title', autocomplete: 'off', 'aria-label': 'Title' });
  title.value = base;
  const groupTitle = () => title.value.trim() || base;
  const ticked = (p: Poem) => p.id === poemId || belongsTo(p.title, base);
  // the ticked ones first, each part in its best-guess order
  let rows = [...sectionOrder(candidates.filter(ticked), base), ...sectionOrder(candidates.filter((p) => !ticked(p)), base)].map((p) => ({
    p,
    box: h('input', { type: 'checkbox', checked: ticked(p), 'aria-label': p.title }),
  }));
  const list = h('div');
  const error = h('div', { class: 'error' });

  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= rows.length) return;
    rows = rows.map((r, k) => (k === i ? rows[j] : k === j ? rows[i] : r));
    draw();
    (list.querySelectorAll('button')[2 * j + (by < 0 ? 0 : 1)] as HTMLButtonElement | undefined)?.focus();
  };
  const draw = () => {
    let n = 0;
    mount(
      list,
      ...rows.map(({ p, box }, i) => {
        const name = nameFrom(p.title, groupTitle());
        const place = box.checked ? ++n : 0;
        return h(
          'div',
          { class: 'row order' },
          h(
            'label',
            { class: 'check' },
            box,
            h(
              'span',
              {},
              h('span', { class: 'title' }, place ? `${place}. ${p.title}` : p.title),
              h('span', { class: 'muted', dir: 'auto' }, ` ${p.lines[0]}`),
              box.checked ? h('div', { class: 'muted' }, name ? `Section name: ${name}` : 'Titled by its line numbers') : null,
            ),
          ),
          h('button', { 'aria-label': `Move ${p.title} up`, disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
          h('button', { 'aria-label': `Move ${p.title} down`, disabled: i === rows.length - 1, onclick: () => move(i, 1) }, '↓'),
        );
      }),
    );
  };
  for (const { box } of rows) box.addEventListener('change', draw);
  title.addEventListener('input', draw);
  draw();

  const save = async () => {
    const t = title.value.trim();
    if (!t) return void (error.textContent = 'Please enter a title.');
    const chosen = rows.filter((r) => r.box.checked).map((r) => r.p);
    if (chosen.length < 2) return void (error.textContent = 'Pick at least two poems.');
    const group: Group = {
      id: newId(),
      title: t,
      author: start.author.trim(),
      folderId: start.folderId,
      createdAt: today(),
    };
    // the whole poem's numbers start where its first section's do
    const firstLine = firstLineOf(chosen[0]);
    if (firstLine !== 1) group.firstLine = firstLine;
    // each section's name comes from its old title
    const sections = chosen.map((p) => {
      const name = nameFrom(p.title, t);
      const next: Poem = { ...p, sectionName: name };
      if (!name) delete next.sectionName;
      return next;
    });
    await saveGroup(group, sections);
    location.hash = `#/group/${group.id}`;
  };

  mount(
    root,
    h('div', { class: 'row spread' }, h('h1', {}, 'Make group'), h('a', { class: 'btn', href: back }, 'Cancel')),
    h('div', { class: 'muted' }, 'Tick the sections of one poem and put them in order. They keep their practice history.'),
    h('label', {}, 'Title of the whole poem'),
    title,
    h('label', {}, 'Sections'),
    list,
    error,
    h('div', { class: 'row', style: 'margin-top:16px' }, h('button', { class: 'primary big', onclick: () => void save() }, 'Make group')),
  );
}

// Adds separate poems, or other groups with all their sections, to a group. Each piece keeps its history, the
// groups added are removed, and the whole poem's own record starts over.
export async function groupAddScreen(root: HTMLElement, id: string) {
  const group = await getGroup(id);
  if (!group) {
    location.hash = '#/';
    return;
  }
  const back = `#/group/${id}`;
  const [poems, groups] = await Promise.all([listPoems(), listGroups()]);
  const sections = sectionsOf(id, poems);
  const additions = addable(group, poems, groups);
  if (sections.length === 0 || additions.length === 0) {
    location.hash = back;
    return;
  }
  type Row = { id: string; title: string; poems: Poem[]; own: boolean; addition?: Addition; box: HTMLInputElement };
  const row = (r: Omit<Row, 'box'>, checked: boolean): Row => ({ ...r, box: h('input', { type: 'checkbox', checked, disabled: r.own, 'aria-label': r.title }) });
  const own = sections.map((p) => row({ id: p.id, title: p.title, poems: [p], own: true }, true));
  const extra = additions.map((x) => row({ id: x.id, title: x.title, poems: x.poems, own: false, addition: x }, !x.group && belongsTo(x.title, group.title)));
  // the ticked ones placed among the sections by a guess, the others after them
  let rows: Row[] = [...placeAdditions(own, extra.filter((r) => r.box.checked), group.title), ...extra.filter((r) => !r.box.checked)];
  const list = h('div');
  const error = h('div', { class: 'error' });

  const chosen = () => rows.filter((r) => r.box.checked);
  const merged = () => mergeInto(group, sections, additions, chosen().map((r) => r.id));
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= rows.length) return;
    rows = rows.map((r, k) => (k === i ? rows[j] : k === j ? rows[i] : r));
    draw();
    (list.querySelectorAll('button')[2 * j + (by < 0 ? 0 : 1)] as HTMLButtonElement | undefined)?.focus();
  };
  const draw = () => {
    const m = merged();
    const ranges = lineRanges(m.sections, m.group.firstLine);
    // each ticked row's lines in the whole poem
    const span = new Map<string, { first: number; last: number }>();
    let k = 0;
    for (const r of chosen()) {
      span.set(r.id, { first: ranges[k].first, last: ranges[k + r.poems.length - 1].last });
      k += r.poems.length;
    }
    let n = 0;
    mount(
      list,
      ...rows.map((r, i) => {
        const at = span.get(r.id);
        const stated = r.addition && statedFirstLine(r.addition);
        const what = r.addition?.group ? `${r.poems.length} sections` : r.poems[0].lines[0];
        return h(
          'div',
          { class: 'row order' },
          h(
            'label',
            { class: 'check' },
            r.box,
            h(
              'span',
              {},
              h('span', { class: 'title' }, at ? `${++n}. ${r.title}` : r.title),
              h('span', { class: 'muted', dir: 'auto' }, ` ${what}`),
              at ? h('div', { class: 'muted' }, `${linesText(at.first, at.last)}${r.own ? '' : ', added'}`) : null,
              at && stated !== undefined && stated !== at.first ? h('div', { class: 'muted' }, `Its own numbers start at line ${stated}.`) : null,
            ),
          ),
          h('button', { 'aria-label': `Move ${r.title} up`, disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
          h('button', { 'aria-label': `Move ${r.title} down`, disabled: i === rows.length - 1, onclick: () => move(i, 1) }, '↓'),
        );
      }),
    );
  };
  for (const r of extra) {
    r.box.addEventListener('change', () => {
      // a newly ticked piece goes where it seems to belong; an unticked one goes back below
      const rest = rows.filter((x) => x !== r);
      const ticked = rest.filter((x) => x.box.checked);
      rows = r.box.checked ? [...placeAdditions(ticked, [r], group.title), ...rest.filter((x) => !x.box.checked)] : [...ticked, r, ...rest.filter((x) => !x.box.checked)];
      draw();
    });
  }
  draw();

  const save = async () => {
    const m = merged();
    if (m.sections.length === sections.length) return void (error.textContent = 'Tick a poem to add.');
    await mergeIntoGroup(m.group, m.sections, m.removedGroups);
    location.hash = back;
  };

  mount(
    root,
    h('div', { class: 'row spread' }, h('h1', {}, 'Add sections'), h('a', { class: 'btn', href: back }, 'Cancel')),
    h(
      'div',
      { class: 'muted' },
      `Add poems or whole poems in sections by ${group.author || 'the same author'} to “${group.title}”, and put them in order. Every line keeps its practice history.${
        group.lastTested ? ' The whole poem’s own record starts over, since it’s a longer poem.' : ''
      }`,
    ),
    list,
    error,
    h('div', { class: 'row', style: 'margin-top:16px' }, h('button', { class: 'primary big', onclick: () => void save() }, 'Add sections')),
  );
}

// What could be added to a group: separate poems and other groups by the same author.
function addable(group: Group, poems: Poem[], groups: Group[]): Addition[] {
  const author = group.author.trim().toLowerCase();
  const ids = new Set(groups.map((g) => g.id));
  const loose = poems
    .filter((p) => (!p.groupId || !ids.has(p.groupId)) && p.author.trim().toLowerCase() === author)
    .map((p): Addition => ({ id: p.id, title: p.title, poems: [p] }));
  const others = groups
    .filter((g) => g.id !== group.id && g.author.trim().toLowerCase() === author)
    .map((g): Addition => ({ id: g.id, title: g.title, poems: sectionsOf(g.id, poems), group: g }))
    .filter((a) => a.poems.length > 0);
  return sectionOrder([...loose, ...others], group.title);
}

// Makes an ungrouped poem into one poem in sections. Its history goes with the lines, and its run-throughs
// become the whole poem's record.
export async function makeSectionsScreen(root: HTMLElement, poemId: string) {
  const poem = await getPoem(poemId);
  if (!poem || (poem.groupId && (await getGroup(poem.groupId)))) {
    location.hash = poem ? `#/poem/${poemId}` : '#/';
    return;
  }
  const back = `#/poem/${poemId}`;
  const title = h('input', { type: 'text', placeholder: 'Title', autocomplete: 'off', 'aria-label': 'Title' });
  title.value = poem.title;
  const firstLine = firstLineOf(poem);
  const breaks = sectionsField(poem, [0], 1, () => title.value.trim() || poem.title, () => firstLine);
  const error = h('div', { class: 'error' });
  const button = h('button', { class: 'primary big', onclick: () => void save() }, 'Make sections');
  const label = () => {
    const starts = breaks.starts();
    button.textContent = typeof starts === 'string' || starts.length < 2 ? 'Make sections' : `Make ${starts.length} sections`;
  };
  title.addEventListener('input', breaks.update);
  for (const el of [title, breaks.input]) el.addEventListener('input', label);
  label();

  const save = async () => {
    const t = title.value.trim();
    if (!t) return void (error.textContent = 'Please enter a title.');
    const starts = breaks.starts();
    if (typeof starts === 'string') return void (error.textContent = starts);
    if (starts.length < 2) return void (error.textContent = `List at least one line after line ${firstLine} where a section starts.`);
    const { groupId: _g, groupOrder: _o, firstLine: _f, ...rest } = poem;
    const group: Group = {
      id: newId(),
      title: t,
      author: poem.author,
      folderId: poem.folderId,
      ...(firstLine !== 1 && { firstLine }),
      createdAt: poem.createdAt,
      // the poem's run-throughs were run-throughs of the whole poem
      ...(poem.lastTested && { lastTested: poem.lastTested, lastFirstPassMisses: poem.lastFirstPassMisses }),
      ...(poem.lastPassed && { lastPassed: poem.lastPassed }),
      ...(poem.passStreak !== undefined && { passStreak: poem.passStreak }),
    };
    if (poem.provenance) {
      const { section: _s, ...whole } = poem.provenance;
      group.provenance = whole;
    }
    await reshapeSections(group, [rest], starts, breaks.names());
    location.hash = `#/group/${group.id}`;
  };

  mount(
    root,
    h('div', { class: 'row spread' }, h('h1', {}, 'Make sections'), h('a', { class: 'btn', href: back }, 'Cancel')),
    h('div', { class: 'muted' }, `Split “${poem.title}” into sections to learn one at a time. Each line keeps its practice history.`),
    h('label', {}, 'Title of the whole poem'),
    title,
    ...breaks.view,
    error,
    h('div', { class: 'row', style: 'margin-top:16px' }, button),
  );
}

// The "Sections start at lines" box and its preview of the sections it makes, for a text of `lines` whose
// sections start now at `current` (from 0). You type the poem's own line numbers, counted from firstLine().
// starts() gives the new starts in the practice lines, from 0, or what's wrong. Each section in the preview
// has a name box; names() gives the names for starts(). A name stays with the line its section starts on,
// so a section whose first line moves starts with no name.
function sectionsField(
  text: { lines: string[]; continues?: boolean[] },
  current: number[],
  count: number,
  title: () => string,
  firstLine: () => number = () => 1,
  currentNames: (string | undefined)[] = [],
) {
  const { lines } = text;
  const numbers = () => labels(lines.length, { continues: text.continues, firstLine: firstLine() });
  const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Sections start at lines', placeholder: 'e.g. 1, 43, 88' });
  const shown = numbers();
  input.value = current.map((s) => shown[s]?.n ?? s + 1).join(', ');
  const preview = h('div');
  const starts = (): number[] | string => {
    const at = parseStarts(input.value, numbers());
    return typeof at === 'string' ? at : at.map((n) => n - 1);
  };
  // names by the practice line their section starts on
  const named = new Map<number, string>();
  current.forEach((s, i) => currentNames[i] && named.set(s, currentNames[i]!));
  const names = (): (string | undefined)[] => {
    const at = starts();
    return typeof at === 'string' ? [] : at.map((s) => named.get(s)?.trim() || undefined);
  };
  const sectionHeading = (s: number, first: number, last: number) => {
    const name = named.get(s)?.trim();
    return name ? `${title()}, ${name}` : sectionTitle(title(), first, last);
  };
  // when the first line number changes, the typed starts move with it
  let shownFirst = firstLine();
  const update = () => {
    const was = shownFirst;
    shownFirst = firstLine();
    // each start keeps its place in the poem: as many lines after the first line as before
    if (shownFirst !== was) {
      input.value = input.value.replace(/[-−–]?\d+/g, (d) => {
        const n = readLineNumber(d);
        return n === undefined ? d : String(afterLines(shownFirst, linesAfter(was, n)));
      });
    }
    const at = starts();
    if (typeof at === 'string') return void mount(preview, h('div', { class: 'error' }, at));
    const ls = numbers();
    const same = at.length === current.length && at.every((s, i) => s === current[i]);
    mount(
      preview,
      same && count > 1 ? null : h('div', { class: 'muted' }, count > 1 ? describe(count, at.length) : at.length > 1 ? `${at.length} sections.` : ''),
      at.length > 1
        ? h(
            'ul',
            { class: 'sections' },
            ...at.map((s, k) => {
              const end = k + 1 < at.length ? at[k + 1] : lines.length;
              const heading = h('strong', {}, sectionHeading(s, ls[s].n, ls[end - 1].n));
              const name = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Name (optional)', 'aria-label': `Name of the section starting at line ${ls[s].n}` });
              name.value = named.get(s) ?? '';
              name.addEventListener('input', () => {
                if (name.value.trim()) named.set(s, name.value);
                else named.delete(s);
                heading.textContent = sectionHeading(s, ls[s].n, ls[end - 1].n);
              });
              // named sections whose first line now falls inside this one lose their names
              const lost = current
                .map((c, i) => ({ c, name: currentNames[i] }))
                .filter((x) => x.name && x.c > s && x.c < end && !at.includes(x.c))
                .map((x) => h('div', { class: 'muted' }, `“${x.name}” started at line ${ls[x.c].n}, so its name isn’t kept.`));
              return h('li', {}, heading, h('div', { class: 'muted', dir: 'auto' }, lines[s]), name, ...lost);
            }),
          )
        : null,
    );
  };
  input.addEventListener('input', update);
  update();
  return {
    input,
    starts,
    names,
    update,
    view: [
      h('label', {}, 'Sections start at lines'),
      input,
      h(
        'div',
        { class: 'muted' },
        `${
          count > 1
            ? 'Change these to move a break, take a number out to join two sections, or add one to split a section. Each line keeps its practice history; a past run-through still counts for a section only if it included every line the section has now. A section keeps its name while its first line stays the same.'
            : `Line ${shown[0]?.n ?? 1} always starts a section. Each line keeps its practice history.`
        }${hasParts(text.continues) ? ' A section starts at the beginning of a line, never between its halves.' : ''}`,
      ),
      preview,
    ],
  };
}

// The "First line number" box, for a passage that doesn't start at line 1, or a poem whose epigraph comes
// before line 1. It opens the full keyboard, since a phone's number pad may have no minus sign. number()
// gives the number, or what's wrong.
export function firstLineField(current: number) {
  const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'First line number', placeholder: '1' });
  if (current !== 1) input.value = String(current);
  const number = (): number | string => {
    const t = input.value.trim();
    if (t === '') return 1;
    if (t === '0') return 'There’s no line 0: line -1 comes just before line 1.';
    return readLineNumber(t) ?? `“${t}” isn’t a line number.`;
  };
  return {
    input,
    number,
    view: [
      h('label', {}, 'First line number'),
      input,
      h('div', { class: 'muted' }, 'For a passage that starts partway through a poem, such as at line 390, or an epigraph before line 1: a 3-line epigraph starts at -3, since there’s no line 0. Leave it empty for line 1.'),
    ],
  };
}

export function folderSelect(folders: { id: string; name: string }[], selected: string): HTMLSelectElement {
  return h(
    'select',
    { 'aria-label': 'Folder' },
    h('option', { value: '' }, 'Unfiled'),
    ...folders.map((f) => h('option', { value: f.id, selected: f.id === selected }, f.name)),
  );
}

// For text whose long lines were divided by hand, one half per practice line: asks, then pairs every two
// lines as the halves of one line. History stays, since no line changes. Gives whether anything was saved.
export async function pairAsHalves(group: Group | undefined, sections: Poem[]): Promise<boolean> {
  const text = combine(sections);
  const r = pairHalves(text, text.starts);
  if (r.endsUnpaired.length > 0) {
    const k = r.endsUnpaired[0];
    const ranges = lineRanges(sections, group?.firstLine);
    alert(
      `Section ${k + 1} (lines ${rangeText(ranges[k].first, ranges[k].last)}) has an odd number of lines, so its last line would have no second half. Move the break after it by one line in Edit, then pair the lines.`,
    );
    return false;
  }
  if (r.pairs === 0) {
    alert('There are no two whole lines in a row to pair.');
    return false;
  }
  const firstLine = group ? group.firstLine ?? 1 : firstLineOf(sections[0]);
  const after = poemLineCount(text.lines.length, r.continues);
  const odd = r.left.length > 0 ? ` ${r.left.length} line${r.left.length === 1 ? ' stays' : 's stay'} whole, since ${r.left.length === 1 ? 'its stanza has' : 'their stanzas have'} an odd number of lines.` : '';
  const ok = confirm(
    `Pair the ${text.lines.length} lines as halves? Lines ${firstLine} and ${firstLine + 1} become line ${firstLine}, lines ${firstLine + 2} and ${firstLine + 3} become line ${firstLine + 1}, and so on, making ${after} lines.${odd} Each half keeps its practice history, and you still practice one half at a time. To undo it, use Edit and take out the bars.`,
  );
  if (!ok) return false;
  const paired = sections.map((p, i) => {
    const out: Poem = { ...p, continues: stored(r.continues.slice(text.starts[i], text.starts[i] + p.lines.length), p.lines.length) };
    if (!out.continues) delete out.continues;
    return out;
  });
  if (group) await saveSectionTexts(group, paired);
  else await savePoem(paired[0]);
  return true;
}
