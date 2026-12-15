import { checkVersions } from '../../tools/versions-check';
import { compose, conflicts, applySuggestion, flagsForHunk, wordDiff, type Accepted, type Piece } from '../compare';
import { listFolders, listGroups, listPoems, saveFolder, saveGroup, savePoem } from '../db';
import { h, mount } from '../dom';
import { byName } from '../folders';
import { findDuplicate, newId, today, type Group, type Poem, type Provenance } from '../model';
import { labels, poemLineCount } from '../numbering';
import { formatText, parseText, type ParsedText } from '../parse';
import { diffLines, parseVersion, type Hunk, type VersionsFile } from '../versions';
import { mapStarts, parseStarts, sectionTitle, split, type Section } from '../sections';
import { plainTypography } from '../typography';
import { divideTools } from './divide';
import { flagView, more, versionInfo, versionLabel } from './sources';

// Opens a versions file (docs/versions-format.md): choose a base version, compare the others with it one
// at a time, accepting or rejecting each variant, then review the text and add the poem.

const KEY = 'versionsFile';

interface State {
  name: string;
  file: VersionsFile;
  texts: Map<string, ParsedText>;
  base: string;
  other?: string;
  accepted: Accepted[];
  corrected: Set<number>; // indexes into file.flags of suggestions put in
  step: 'compare' | 'review';
}

let state: State | undefined;

// The file with typographic variants made plain (src/typography.ts), so versions differing only in, say,
// curly versus straight apostrophes match.
function plain(file: VersionsFile): VersionsFile {
  return {
    ...file,
    versions: file.versions.map((v) => ({ ...v, text: plainTypography(v.text) })),
    flags: file.flags?.map((f) => ({
      ...f,
      quote: plainTypography(f.quote),
      ...(f.suggest !== undefined && { suggest: plainTypography(f.suggest) }),
    })),
  };
}

function start(name: string, raw: VersionsFile): State {
  const file = plain(raw);
  const ids = file.versions.map((v) => v.id);
  const base = file.recommendation?.base ?? ids[0];
  return {
    name,
    file,
    texts: new Map(file.versions.map((v) => [v.id, parseVersion(v.text)])),
    base,
    other: ids.find((id) => id !== base),
    accepted: [],
    corrected: new Set(),
    step: 'compare',
  };
}

// Reads a versions file chosen on the Add poem screen and opens it, or returns why it can't be used.
export async function openVersionsFile(f: File): Promise<string | undefined> {
  let data: unknown;
  try {
    data = JSON.parse((await f.text()).replace(/^﻿/, ''));
  } catch {
    return `${f.name} isn’t a versions file.`;
  }
  const errors = checkVersions(data).filter((i) => i.level === 'error');
  if (errors.length) {
    const rest = errors.length > 2 ? ` (${errors.length - 2} more problems)` : '';
    return `${f.name} can’t be used: ${errors.slice(0, 2).map((e) => e.message).join(' ')}${rest}`;
  }
  state = start(f.name, data as VersionsFile);
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ name: f.name, file: data }));
  } catch {
    // only needed to survive a reload
  }
  location.hash = '#/versions';
}

function restore(): State | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    return saved ? start(saved.name, saved.file) : undefined;
  } catch {
    return undefined;
  }
}

function close() {
  state = undefined;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing to remove
  }
}

const sameHunk = (a: Hunk, b: Hunk) => a.baseStart === b.baseStart && a.otherStart === b.otherStart;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function where(h: Hunk) {
  if (h.baseStart === h.baseEnd) return h.baseStart === 0 ? 'Before line 1' : `After line ${h.baseStart}`;
  return h.baseEnd - h.baseStart === 1 ? `Line ${h.baseStart + 1}` : `Lines ${h.baseStart + 1}–${h.baseEnd}`;
}

function line(pieces: Piece[]) {
  return h('div', { class: 'vline', dir: 'auto' }, ...pieces.map((p) => (p.changed ? h('mark', {}, p.text) : p.text)));
}

// One side of a hunk: the version's id beside its lines, with changed words marked.
function side(id: string, t: ParsedText, startAt: number, rows: Piece[][]) {
  return h(
    'div',
    { class: 'variant' },
    h('span', { class: 'vid' }, id),
    h(
      'div',
      { class: 'vlines' },
      rows.length === 0 ? h('div', { class: 'muted' }, '(no line here)') : null,
      ...rows.flatMap((r, k) => [
        t.breakBefore[startAt + k] && startAt + k > 0 ? h('div', { class: 'muted break' }, 'stanza break') : null,
        line(r),
      ]),
    ),
  );
}

function hunkRows(base: ParsedText, other: ParsedText, hk: Hunk): [Piece[][], Piece[][]] {
  const a = base.lines.slice(hk.baseStart, hk.baseEnd);
  const b = other.lines.slice(hk.otherStart, hk.otherEnd);
  if (a.length === b.length) {
    const pairs = a.map((x, i) => wordDiff(x, b[i]));
    return [pairs.map((p) => p[0]), pairs.map((p) => p[1])];
  }
  const whole = (x: string) => [{ text: x, changed: true }];
  return [a.map(whole), b.map(whole)];
}

export async function versionsScreen(root: HTMLElement) {
  state ??= restore();
  if (!state) {
    location.hash = '#/add';
    return;
  }
  const s = state;
  const { file } = s;
  const flags = file.flags ?? [];
  const [folders, poems, groups] = await Promise.all([listFolders(), listPoems(), listGroups()]);

  const render = () => {
    const y = window.scrollY;
    mount(root, ...(s.step === 'compare' ? compareView() : reviewView()));
    window.scrollTo(0, y);
  };
  const rerender = () => render();

  const composed = () => {
    const out = compose(s.texts.get(s.base)!, s.accepted);
    for (const i of s.corrected) applySuggestion(out, flags[i]);
    return out;
  };

  const compareView = () => {
    const ids = file.versions.map((v) => v.id);
    const baseText = s.texts.get(s.base)!;
    const differ = ids.some((id) => diffLines(baseText, s.texts.get(id)!).length > 0);
    const versionSelect = (value: string, ids: string[], label: (id: string) => string, onchange: (id: string) => void) => {
      const sel = h(
        'select',
        { onchange: () => onchange(sel.value) },
        ...ids.map((id) => h('option', { value: id, selected: id === value }, label(id))),
      );
      return sel;
    };
    const byId = (id: string) => file.versions.find((v) => v.id === id)!;
    const recommended = (id: string) => (id === file.recommendation?.base ? ' (recommended)' : '');

    const baseFlags = flags.map((f, i) => [f, i] as const).filter(([f]) => f.version === s.base);
    const others = ids.filter((id) => id !== s.base);
    const other = s.other && others.includes(s.other) ? s.other : others[0];
    const hunks = other ? diffLines(baseText, s.texts.get(other)!) : [];
    const takenCount = s.accepted.length;

    return [
      h('div', { class: 'row spread' }, h('h1', {}, 'Choose a version'), h('a', { class: 'btn', href: '#/add', onclick: close }, 'Cancel')),
      h('div', { class: 'title' }, file.title),
      h('div', { class: 'muted' }, [file.author, `${plural(ids.length, 'version')} in ${s.name}`].filter(Boolean).join(' · ')),
      file.recommendation
        ? h('div', { class: 'card' }, h('strong', {}, `Recommended: ${file.recommendation.base}. `), file.recommendation.summary, more(file.recommendation.detail))
        : differ
          ? h('div', { class: 'card muted' }, 'This file has no recommendation on which version to use.')
          : null,

      h('label', {}, 'Start from'),
      versionSelect(s.base, ids, (id) => versionLabel(byId(id)) + recommended(id), (id) => {
        s.base = id;
        s.accepted = [];
        s.corrected.clear();
        s.other = ids.find((x) => x !== id);
        rerender();
      }),
      versionInfo(byId(s.base)),
      ...baseFlags.map(([f, i]) =>
        flagView(
          f,
          true,
          f.suggest !== undefined
            ? h(
                'button',
                {
                  class: s.corrected.has(i) ? 'choice on' : 'choice',
                  'aria-pressed': String(s.corrected.has(i)),
                  onclick: () => {
                    if (s.corrected.has(i)) s.corrected.delete(i);
                    else s.corrected.add(i);
                    rerender();
                  },
                },
                s.corrected.has(i) ? 'Suggestion used' : `Use “${f.suggest}”`,
              )
            : null,
        ),
      ),

      other ? h('label', {}, 'Compare with') : h('div', { class: 'muted' }, 'This is the only version.'),
      other
        ? versionSelect(
            other,
            others,
            (id) => {
              const n = diffLines(baseText, s.texts.get(id)!).length;
              return `${versionLabel(byId(id))}: ${n ? plural(n, 'difference') : 'same text'}`;
            },
            (id) => {
              s.other = id;
              rerender();
            },
          )
        : null,
      other ? versionInfo(byId(other)) : null,
      other && hunks.length === 0 ? h('div', { class: 'muted' }, `Same text as ${s.base}.`) : null,
      ...hunks.map((hk) => {
        const otherText = s.texts.get(other!)!;
        const [rowsA, rowsB] = hunkRows(baseText, otherText, hk);
        const taken = s.accepted.some((a) => a.version === other && sameHunk(a.hunk, hk));
        const elsewhere = s.accepted.find((a) => a.version !== other && conflicts(a.hunk, hk));
        const choose = (take: boolean) => {
          s.accepted = s.accepted.filter((a) => !(a.version === other && sameHunk(a.hunk, hk)));
          if (take) {
            s.accepted = s.accepted.filter((a) => !conflicts(a.hunk, hk));
            s.accepted.push({ version: other!, hunk: hk, text: otherText });
          }
          rerender();
        };
        return h(
          'div',
          { class: 'card hunk' },
          h('div', { class: 'muted' }, where(hk)),
          side(s.base, baseText, hk.baseStart, rowsA),
          side(other!, otherText, hk.otherStart, rowsB),
          ...flagsForHunk(hk, flags, s.base, other!).map((f) => flagView(f, true)),
          elsewhere && !taken ? h('div', { class: 'muted' }, `You’re using ${elsewhere.version}’s reading here.`) : null,
          h(
            'div',
            { class: 'row' },
            h('button', { class: !taken ? 'choice on' : 'choice', 'aria-pressed': String(!taken), onclick: () => choose(false) }, `Keep ${s.base}`),
            h('button', { class: taken ? 'choice on' : 'choice', 'aria-pressed': String(taken), onclick: () => choose(true) }, `Use ${other}`),
          ),
        );
      }),

      h(
        'div',
        { class: 'muted', style: 'margin-top:16px' },
        `Text: ${s.base}` +
          (takenCount ? `, with ${plural(takenCount, 'reading')} from other versions` : '') +
          (s.corrected.size ? `, ${plural(s.corrected.size, 'suggested correction')}` : '') +
          '.',
      ),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            class: 'primary big',
            onclick: () => {
              s.step = 'review';
              mount(root, ...reviewView());
              window.scrollTo(0, 0);
            },
          },
          'Next: review the text',
        ),
      ),
    ];
  };

  const reviewView = () => {
    const chosen = composed();
    const initial = formatText(chosen);
    const title = h('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Title' });
    title.value = file.title;
    const author = h('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Author' });
    author.value = file.author;
    const text = h('textarea', { dir: 'auto', 'aria-label': 'Text' });
    text.value = initial;
    // Section starts from the file, moved to match the chosen text; you can change them.
    const starts = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Sections start at lines', placeholder: 'e.g. 1, 43, 88' });
    starts.value = file.sections ? mapStarts(file.sections.map((x) => x.startLine), chosen).join(', ') : '';
    // the file's section names, by the line each section starts on in the chosen text; a name stays with its line
    let names = new Map<number, string>();
    for (const x of file.sections ?? []) {
      const at = mapStarts([x.startLine], chosen)[0];
      if (at !== undefined && x.label?.trim() && !names.has(at)) names.set(at, x.label.trim());
    }
    // Dividing prose into lines moves the lines after it, and the section starts and names with them.
    const divide = divideTools(text, (renumber) => {
      starts.value = starts.value.replace(/\d+/g, (n) => String(renumber(Number(n))));
      names = new Map([...names].map(([at, name]) => [renumber(at), name]));
      update();
    });

    // The file's folder if you have one of that name, a new one if not; otherwise the folder being viewed.
    const wanted = file.folder?.trim();
    const match = wanted ? folders.find((f) => f.name.trim().toLowerCase() === wanted.toLowerCase()) : undefined;
    const NEW = '__new';
    const selected = wanted ? (match?.id ?? NEW) : (localStorage.getItem('folder') ?? '');
    const folder = h(
      'select',
      { 'aria-label': 'Folder' },
      h('option', { value: '' }, 'Unfiled'),
      ...byName(folders).map((f) => h('option', { value: f.id, selected: f.id === selected }, f.name)),
      wanted && !match ? h('option', { value: NEW, selected: true }, `New folder: ${wanted}`) : null,
    );
    const error = h('div', { class: 'error' });
    const preview = h('div');
    const addButton = h('button', { class: 'primary big', onclick: () => void save() }, 'Add poem');

    // The poems that Add will make: the whole text, or one per section, titled with its name or line numbers.
    const plan = (): { title: string; section?: Section; name?: string; text: ParsedText }[] | string => {
      const parsed = parseText(text.value);
      const t = title.value.trim();
      if (!t) return 'Please enter a title.';
      if (parsed.lines.length === 0) return 'The poem text is empty.';
      const at = parseStarts(starts.value, labels(parsed.lines.length, { continues: parsed.continues }));
      if (typeof at === 'string') return at;
      if (at.length === 1) return [{ title: t, text: parsed }];
      return split(parsed, at).map((sec) => {
        const name = names.get(sec.first);
        return { title: name ? `${t}, ${name}` : sectionTitle(t, sec.first, sec.last), section: sec, name, text: sec.text };
      });
    };

    const update = () => {
      const p = plan();
      error.textContent = '';
      if (typeof p === 'string') {
        mount(preview);
        addButton.textContent = 'Add poem';
        return;
      }
      const parsedNow = parseText(text.value);
      const lines = poemLineCount(parsedNow.lines.length, parsedNow.continues);
      addButton.textContent = p.length === 1 ? 'Add poem' : `Add in ${p.length} sections`;
      mount(
        preview,
        p.length > 1
          ? h('ul', { class: 'sections' }, ...p.map((x) => h('li', {}, h('strong', {}, x.title), h('div', { class: 'muted', dir: 'auto' }, x.text.lines[0]))))
          : lines > 60
            ? h('div', { class: 'muted' }, `${lines} lines. Long poems are easier to learn in sections of about 50 lines.`)
            : null,
      );
    };
    for (const el of [title, text, starts]) el.addEventListener('input', update);

    const save = async () => {
      const p = plan();
      if (typeof p === 'string') return void (error.textContent = p);
      const clashes = p.filter((x) => findDuplicate(poems, x.title, author.value)).map((x) => x.title);
      if (p.length > 1) {
        const t = title.value.trim();
        const g = findDuplicate(groups, t, author.value);
        if (g) clashes.unshift(g.title);
      }
      if (clashes.length && !confirm(`You already have ${clashes.map((t) => `“${t}”`).join(', ')}. Add anyway?`)) return;
      let folderId = folder.value || undefined;
      if (folderId === NEW) {
        folderId = newId();
        await saveFolder({ id: folderId, name: wanted! });
      }
      const provenance: Provenance = {
        added: today(),
        file: s.name,
        base: s.base,
        ...(s.accepted.length && {
          accepted: [...s.accepted]
            .sort((a, b) => a.hunk.baseStart - b.hunk.baseStart)
            .map((a) => ({ version: a.version, line: a.hunk.baseStart + 1 })),
        }),
        ...(s.corrected.size && { corrected: [...s.corrected].sort((a, b) => a - b) }),
        ...(text.value !== initial && { edited: true }),
        ...(file.recommendation && { recommendation: file.recommendation }),
        versions: file.versions.map(({ text: _text, ...rest }) => rest),
        ...(flags.length && { flags }),
      };
      const poemOf = (x: (typeof p)[number]): Poem => ({
        id: newId(),
        title: x.title,
        author: author.value.trim(),
        folderId,
        ...x.text,
        createdAt: today(),
        provenance: x.section ? { ...provenance, section: { first: x.section.first, last: x.section.last } } : provenance,
        ...(x.name && { sectionName: x.name }),
      });
      if (p.length === 1) {
        const poem = poemOf(p[0]);
        await savePoem(poem);
        close();
        location.hash = `#/poem/${poem.id}`;
        return;
      }
      // one poem in sections: a group, with each section a poem of its own
      const group: Group = { id: newId(), title: title.value.trim(), author: author.value.trim(), folderId, createdAt: today(), provenance };
      await saveGroup(group, p.map(poemOf));
      close();
      location.hash = `#/group/${group.id}`;
    };

    update();
    return [
      h(
        'div',
        { class: 'row spread' },
        h('h1', {}, 'Review and add'),
        h(
          'button',
          {
            onclick: () => {
              s.step = 'compare';
              render();
            },
          },
          'Back',
        ),
      ),
      h('label', {}, 'Title'),
      title,
      findDuplicate(poems, file.title, file.author) || findDuplicate(groups, file.title, file.author) ? h('div', { class: 'muted' }, 'You already have a poem with this title and author.') : null,
      h('label', {}, 'Author'),
      author,
      h('label', {}, 'Folder'),
      folder,
      h('label', {}, 'Text'),
      text,
      h('div', { class: 'muted' }, 'You can still correct the text here. Going back discards edits to it.'),
      divide,
      h('label', {}, 'Sections start at lines'),
      starts,
      h('div', { class: 'muted' }, 'Leave empty to add the poem whole. With sections, it’s added as one poem in sections, each practiced on its own and titled with its name from the file or its line numbers.'),
      preview,
      error,
      h('div', { class: 'row', style: 'margin-top:16px' }, addButton),
    ];
  };

  render();
}
