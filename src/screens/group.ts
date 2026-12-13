import { deleteGroup, getGroup, getPoem, listFolders, listGroups, listPoems, reshapeSections, saveGroup, ungroup } from '../db';
import { h, mount } from '../dom';
import { byName } from '../folders';
import { combine, groupStatus, lineRanges, nextSection, parseSectionTitle, sectionsOf, unpassed } from '../groups';
import { describe, startsOf } from '../reshape';
import { parseStarts, sectionTitle } from '../sections';
import { newId, today, type Group, type Poem } from '../model';
import { streakText } from '../session';
import { provenanceView } from './sources';

const linesText = (first: number, last: number) => (first === last ? `Line ${first}` : `Lines ${first}-${last}`);

// A long poem's page: its sections in order, what to practice next, and the group's own buttons.
export async function groupScreen(root: HTMLElement, id: string) {
  const group = await getGroup(id);
  if (!group) {
    location.hash = '#/';
    return;
  }
  const sections = sectionsOf(id, await listPoems());
  const ranges = lineRanges(sections);
  const folderName = (await listFolders()).find((f) => f.id === group.folderId)?.name;
  const total = ranges.at(-1)?.last ?? 0;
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
    h('div', { class: 'muted' }, `${sections.length} section${sections.length === 1 ? '' : 's'} · ${total} lines · ${groupStatus(group, sections)}`),
    // the whole poem's own record, from whole-poem run-throughs
    group.lastTested
      ? h(
          'div',
          { class: 'muted' },
          `Whole poem last tested ${group.lastTested} · ${
            group.passStreak ? streakText(group.passStreak) : `${group.lastFirstPassMisses} of ${total} lines missed`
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
            h('a', { class: 'btn primary big', href: `#/practice/${next.poem.id}` }, `Practice ${linesText(nextRange.first, nextRange.last).toLowerCase()}`),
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
              ? `All ${total} lines in order. A clean run passes every section.`
              : `All ${total} lines in order. ${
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
        h('div', { class: 'title' }, linesText(ranges[i].first, ranges[i].last)),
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
  const breaks = sectionsField(combine(sections).lines, startsOf(sections), sections.length, () => title.value.trim() || group.title);
  title.addEventListener('input', breaks.update);

  const save = async () => {
    if (!title.value.trim()) return void (error.textContent = 'Please enter a title.');
    const starts = breaks.starts();
    if (typeof starts === 'string') return void (error.textContent = starts);
    const changed = { ...group, title: title.value.trim(), author: author.value.trim(), folderId: folder.value || undefined };
    if (sections.length > 0) await reshapeSections(changed, sections, starts);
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
    ...breaks.view,
    error,
    h('div', { class: 'row', style: 'margin-top:16px' }, h('button', { class: 'primary big', onclick: () => void save() }, 'Save')),
  );
}

// Groups separate poems, starting from one of them, as the sections of one poem.
export async function makeGroupScreen(root: HTMLElement, poemId: string) {
  const start = await getPoem(poemId);
  if (!start) {
    location.hash = '#/';
    return;
  }
  const groupIds = new Set((await listGroups()).map((g) => g.id));
  const free = (p: Poem) => !p.groupId || !groupIds.has(p.groupId);
  const sameAuthor = (p: Poem) => p.author.trim().toLowerCase() === start.author.trim().toLowerCase();
  // poems by the same author that aren't in a group, in title order, numbers counting as numbers
  const candidates = (await listPoems())
    .filter((p) => free(p) && sameAuthor(p))
    .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
  const base = parseSectionTitle(start.title)?.base ?? start.title;
  const sameBase = (p: Poem) => (parseSectionTitle(p.title)?.base ?? '').toLowerCase() === base.toLowerCase();
  const back = `#/poem/${poemId}`;

  const title = h('input', { type: 'text', placeholder: 'Title', autocomplete: 'off', 'aria-label': 'Title' });
  title.value = base;
  const boxes = candidates.map((p) => {
    const box = h('input', { type: 'checkbox', checked: p.id === poemId || sameBase(p) });
    return { p, box };
  });
  const error = h('div', { class: 'error' });

  const save = async () => {
    const t = title.value.trim();
    if (!t) return void (error.textContent = 'Please enter a title.');
    const chosen = boxes.filter((b) => b.box.checked).map((b) => b.p);
    if (chosen.length < 2) return void (error.textContent = 'Pick at least two poems.');
    const group: Group = {
      id: newId(),
      title: t,
      author: start.author.trim(),
      folderId: start.folderId,
      createdAt: today(),
    };
    await saveGroup(group, chosen);
    location.hash = `#/group/${group.id}`;
  };

  mount(
    root,
    h('div', { class: 'row spread' }, h('h1', {}, 'Make group'), h('a', { class: 'btn', href: back }, 'Cancel')),
    h('div', { class: 'muted' }, 'Pick the sections of one poem. They keep their practice history and are numbered in this order.'),
    h('label', {}, 'Title of the whole poem'),
    title,
    h('label', {}, 'Sections'),
    ...boxes.map(({ p, box }) =>
      h('label', { class: 'check' }, box, h('span', {}, h('span', { class: 'title' }, p.title), h('span', { class: 'muted', dir: 'auto' }, ` ${p.lines[0]}`))),
    ),
    error,
    h('div', { class: 'row', style: 'margin-top:16px' }, h('button', { class: 'primary big', onclick: () => void save() }, 'Make group')),
  );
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
  const breaks = sectionsField(poem.lines, [0], 1, () => title.value.trim() || poem.title);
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
    if (starts.length < 2) return void (error.textContent = 'List at least one line after line 1 where a section starts.');
    const { groupId: _g, groupOrder: _o, ...rest } = poem;
    const group: Group = {
      id: newId(),
      title: t,
      author: poem.author,
      folderId: poem.folderId,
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
    await reshapeSections(group, [rest], starts);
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
// sections start now at `current` (from 0). starts() gives the new starts, from 0, or what's wrong.
function sectionsField(lines: string[], current: number[], count: number, title: () => string) {
  const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Sections start at lines', placeholder: 'e.g. 1, 43, 88' });
  input.value = current.map((s) => s + 1).join(', ');
  const preview = h('div');
  const starts = (): number[] | string => {
    const at = parseStarts(input.value, lines.length);
    return typeof at === 'string' ? at : at.map((n) => n - 1);
  };
  const update = () => {
    const at = starts();
    if (typeof at === 'string') return void mount(preview, h('div', { class: 'error' }, at));
    const same = at.length === current.length && at.every((s, i) => s === current[i]);
    mount(
      preview,
      same && count > 1 ? null : h('div', { class: 'muted' }, count > 1 ? describe(count, at.length) : at.length > 1 ? `${at.length} sections.` : ''),
      at.length > 1
        ? h(
            'ul',
            { class: 'sections' },
            ...at.map((s, k) => {
              const last = k + 1 < at.length ? at[k + 1] : lines.length;
              return h('li', {}, h('strong', {}, sectionTitle(title(), s + 1, last)), h('div', { class: 'muted', dir: 'auto' }, lines[s]));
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
    update,
    view: [
      h('label', {}, 'Sections start at lines'),
      input,
      h(
        'div',
        { class: 'muted' },
        count > 1
          ? 'Change these to move a break, take a number out to join two sections, or add one to split a section. Each line keeps its practice history; a past run-through still counts for a section only if it included every line the section has now.'
          : 'Line 1 always starts a section. Each line keeps its practice history.',
      ),
      preview,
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
