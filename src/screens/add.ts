import { getGroup, getPoem, listFolders, listPoems, renumberGroup, savePoem, updatePoem } from '../db';
import { h, mount } from '../dom';
import { byName } from '../folders';
import { firstLineOf } from '../groups';
import { findDuplicate, newId, today, type Poem, type Provenance } from '../model';
import { formatText, parseText } from '../parse';
import { lineMapping } from '../remap';
import { firstLineField } from './group';
import { divideTools } from './divide';
import { openVersionsFile } from './versions';

// Adds a new poem, or edits an existing one when `id` is given.
export async function addScreen(root: HTMLElement, id?: string) {
  const existing = id ? await getPoem(id) : undefined;
  if (id && !existing) {
    location.hash = '#/';
    return;
  }
  const back = existing ? `#/poem/${existing.id}` : '#/';
  // A section's title, author and folder follow its group's, so only its text is edited here.
  const group = existing?.groupId ? await getGroup(existing.groupId) : undefined;
  const folders = byName(await listFolders());
  // a new poem goes in the folder being viewed in the poem list, if any
  const folderIds = new Set(folders.map((f) => f.id));
  const viewing = localStorage.getItem('folder') ?? '';
  const initialFolder = existing ? existing.folderId ?? '' : viewing;
  const folder = h(
    'select',
    { 'aria-label': 'Folder' },
    h('option', { value: '' }, 'Unfiled'),
    ...folders.map((f) => h('option', { value: f.id, selected: f.id === initialFolder && folderIds.has(f.id) }, f.name)),
  );

  const title = h('input', { type: 'text', placeholder: 'Title', autocomplete: 'off' });
  const author = h('input', { type: 'text', placeholder: 'Author', autocomplete: 'off' });
  const text = h('textarea', {
    placeholder: 'Paste the poem here. Blank lines separate stanzas.',
    dir: 'auto',
  });
  const error = h('div', { class: 'error' });
  if (existing) {
    title.value = existing.title;
    author.value = existing.author;
    text.value = formatText(existing);
  }

  const file = h('input', {
    type: 'file',
    accept: 'text/plain,.txt',
    onchange: async () => {
      const f = file.files?.[0];
      if (!f) return;
      text.value = await f.text();
      if (!title.value) title.value = f.name.replace(/\.[^.]+$/, '');
    },
  });

  // A file of several versions to compare (docs/versions-format.md), such as one an AI assistant made.
  const versionsFile = h('input', {
    type: 'file',
    accept: 'application/json,.json,text/plain,.txt',
    onchange: async () => {
      const f = versionsFile.files?.[0];
      if (!f) return;
      error.textContent = (await openVersionsFile(f)) ?? '';
      versionsFile.value = '';
    },
  });

  // a section's own name, which titles it in place of its line numbers
  const sectionName = h('input', { type: 'text', placeholder: 'e.g. I-III', autocomplete: 'off', 'aria-label': 'Section name' });
  sectionName.value = existing?.sectionName ?? '';

  // where the numbers start, for a poem that isn't a section (a section's follow its group's)
  const first = firstLineField(existing ? firstLineOf(existing) : 1);

  const save = async () => {
    const { lines, breakBefore, continues } = parseText(text.value);
    if (!title.value.trim()) return void (error.textContent = 'Please enter a title.');
    if (lines.length === 0) return void (error.textContent = 'The poem text is empty.');
    const firstLine = group ? existing?.firstLine : first.number();
    if (typeof firstLine === 'string') return void (error.textContent = firstLine);
    const twin = !group && findDuplicate(await listPoems(), title.value, author.value, existing?.id);
    if (twin && !confirm(`You already have “${twin.title}”${twin.author ? ` by ${twin.author}` : ''}. Save another poem with the same title?`)) return;
    const fields = {
      title: title.value.trim(),
      author: author.value.trim(),
      folderId: folder.value || undefined,
      lines,
      breakBefore,
    };
    // Only the marks are stored: no halves and a start at 1 leave the poem as it was before numbering.
    const numbering = (p: Poem, from: Provenance | undefined): Poem => {
      const out: Poem = { ...p, continues, firstLine };
      if (!continues) delete out.continues;
      if (firstLine === (from?.section?.first ?? 1)) delete out.firstLine;
      return out;
    };
    if (existing) {
      const changed = existing.lines.join('\n') !== lines.join('\n');
      // Once the text changes, it is no longer just the section it came from; its numbers stay as they were.
      const provenance = existing.provenance && changed ? { ...existing.provenance, section: undefined, edited: true } : existing.provenance;
      const next = numbering({ ...existing, ...fields, provenance }, provenance);
      if (group) {
        const name = sectionName.value.trim();
        if (name) next.sectionName = name;
        else delete next.sectionName;
      }
      await updatePoem(next, lineMapping(existing.lines, lines));
      // later sections' line numbers, and so their titles, may have changed
      if (group) await renumberGroup(group.id);
    } else {
      await savePoem(numbering({ id: newId(), ...fields, createdAt: today() }, undefined));
    }
    location.hash = back;
  };

  mount(
    root,
    h(
      'div',
      { class: 'row spread' },
      h('h1', {}, group ? 'Edit section' : existing ? 'Edit poem' : 'Add poem'),
      h('a', { class: 'btn', href: back }, 'Cancel'),
    ),
    group && h('h2', {}, existing!.title),
    group && h('div', { class: 'muted' }, `A section of “${group.title}”. Edit the whole poem to change its title, author or folder.`),
    group && h('label', {}, 'Section name'),
    group && sectionName,
    group && h('div', { class: 'muted' }, 'Optional, such as I-III or Epigraph. Without one, the section is titled by its line numbers.'),
    !group && h('label', {}, 'Title'),
    !group && title,
    !group && h('label', {}, 'Author'),
    !group && author,
    !group && folders.length > 0 && h('label', {}, 'Folder'),
    !group && folders.length > 0 && folder,
    h('label', {}, 'Text'),
    text,
    h('div', { class: 'muted' }, 'To learn a long line in halves, put a | where it divides: first half | second half. Both halves share the line’s number.'),
    divideTools(text),
    existing
      ? h('div', { class: 'muted' }, 'Practice history stays with lines that are unchanged or edited in place.')
      : null,
    ...(group ? [] : first.view),
    h('label', {}, existing ? 'Or replace with a .txt file' : 'Or load from a .txt file'),
    file,
    !existing && h('label', {}, 'Or open a versions file'),
    !existing && h('div', { class: 'muted' }, 'Versions of a poem to compare, with their sources, such as a file an AI assistant made.'),
    !existing && versionsFile,
    error,
    h('div', { class: 'row', style: 'margin-top:16px' }, h('button', { class: 'primary big', onclick: () => void save() }, 'Save')),
  );
}
