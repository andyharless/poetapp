import { compareByAuthor } from '../authors';
import { deleteFolder, exportAll, importAll, listFolders, listGroups, listPoems, saveFolder, saveGroup } from '../db';
import { h, isTouchDevice, mount } from '../dom';
import { byName, inFolder, validChoice, type FolderChoice } from '../folders';
import { groupOffers, groupStatus, oldestDate, sectionsOf, type GroupOffer } from '../groups';
import { newId, type Backup, type Group, type Poem } from '../model';
import { hasParts, linesText, poemLineCount } from '../numbering';
import { newSeed, shuffled } from '../shuffle';

type Sort = 'title' | 'author' | 'stale' | 'passed' | 'random';

// A row of the list: a poem, or a group standing for all its sections.
interface Entry {
  id: string;
  title: string;
  author: string;
  folderId?: string;
  lastTested?: string; // for a group, its most neglected section's ('' if one was never tested)
  lastPassed?: string;
  poem?: Poem;
  group?: { group: Group; sections: Poem[] };
}

function sortEntries(entries: Entry[], by: Sort, seed: string): Entry[] {
  if (by === 'random') return shuffled(entries, seed);
  const copy = [...entries];
  if (by === 'stale') {
    // never tested first, then oldest test date first
    copy.sort((a, b) => (a.lastTested ?? '').localeCompare(b.lastTested ?? '') || a.title.localeCompare(b.title));
  } else if (by === 'passed') {
    // never passed first, then oldest pass date first
    copy.sort((a, b) => (a.lastPassed ?? '').localeCompare(b.lastPassed ?? '') || a.title.localeCompare(b.title));
  } else if (by === 'author') {
    copy.sort(compareByAuthor);
  } else {
    copy.sort((a, b) => a.title.localeCompare(b.title));
  }
  return copy;
}

// On a phone or tablet, shares the backup (so it can go to a cloud storage app). On a
// computer, or if sharing isn't possible, saves it as a download. Returns a note for the user.
async function exportBackup(): Promise<string | undefined> {
  const json = JSON.stringify(await exportAll(), null, 2);
  const base = `rhapsode-backup-${new Date().toISOString().slice(0, 10)}`;
  const asJson = new File([json], `${base}.json`, { type: 'application/json' });
  const asText = new File([json], `${base}.txt`, { type: 'text/plain' });
  // Chrome on Android refuses to share .json files (while canShare still says yes) but
  // shares plain text, so try .txt first there. Both import the same way.
  const candidates = /Android/i.test(navigator.userAgent) ? [asText, asJson] : [asJson, asText];
  let problem = 'share' in navigator ? 'this browser can’t share files' : 'this browser can’t share';
  for (const f of isTouchDevice() ? candidates : []) {
    if (!navigator.canShare?.({ files: [f] })) continue;
    try {
      await navigator.share({ files: [f], title: f.name });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      problem = `sharing failed (${(e as Error).name}: ${(e as Error).message})`;
    }
  }
  const url = URL.createObjectURL(asJson);
  const a = h('a', { href: url, download: asJson.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return isTouchDevice()
    ? `Saved ${asJson.name} to Downloads, because ${problem}.`
    : `Downloaded ${asJson.name}.`;
}

// Sets of sections added before groups existed that you said Not now to, so they aren't offered again.
const DISMISSED = 'groupOffersDismissed';
const dismissed = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED) ?? '[]') as string[];
  } catch {
    return [];
  }
};

export async function listScreen(root: HTMLElement) {
  const [poems, folders, groups] = await Promise.all([listPoems(), listFolders(), listGroups()]);
  const groupIds = new Set(groups.map((g) => g.id));
  const entries: Entry[] = [
    ...poems.filter((p) => !p.groupId || !groupIds.has(p.groupId)).map((p) => ({ ...p, poem: p })),
    ...groups.flatMap((g) => {
      const sections = sectionsOf(g.id, poems);
      if (sections.length === 0) return [];
      return [
        {
          id: g.id,
          title: g.title,
          author: g.author,
          folderId: g.folderId,
          lastTested: oldestDate(sections, 'lastTested'),
          lastPassed: oldestDate(sections, 'lastPassed'),
          group: { group: g, sections },
        },
      ];
    }),
  ];
  const skip = new Set(dismissed());
  const offers = groupOffers(poems, groupIds).filter((o) => !skip.has(o.key));
  const folderIds = new Set(folders.map((f) => f.id));
  const folderNames = new Map(folders.map((f) => [f.id, f.name]));
  let sort: Sort = (localStorage.getItem('sort') as Sort) || 'title';
  let seed = localStorage.getItem('shuffleSeed') || newSeed();
  let choice: FolderChoice = validChoice(localStorage.getItem('folder'), folderIds);
  const listEl = h('div');
  const folderBar = h('div');
  const status = h('div', { class: 'muted' });
  const count = (c: FolderChoice) => entries.filter((p) => inFolder(p, c, folderIds)).length;
  const reload = () => void listScreen(root);

  // "Group the 3 sections of Inferno II?", for sections added before groups existed
  const offerCard = (o: GroupOffer) =>
    h(
      'div',
      { class: 'card offer' },
      h('div', {}, `Group the ${o.sections.length} sections of ${o.title}?`),
      h('div', { class: 'muted' }, 'They keep their practice history.'),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            class: 'primary',
            onclick: async () => {
              const first = o.sections[0];
              const group: Group = {
                id: newId(),
                title: o.title,
                author: o.author,
                folderId: first.folderId,
                createdAt: o.sections.map((p) => p.createdAt).sort()[0],
                ...(o.firstLine !== 1 && { firstLine: o.firstLine }),
              };
              // the whole text's sources, as the sections recorded them
              if (first.provenance) {
                const { section: _s, ...whole } = first.provenance;
                group.provenance = whole;
              }
              await saveGroup(group, o.sections);
              reload();
            },
          },
          'Group',
        ),
        h(
          'button',
          {
            onclick: () => {
              localStorage.setItem(DISMISSED, JSON.stringify([...dismissed(), o.key]));
              reload();
            },
          },
          'Not now',
        ),
      ),
    );

  const groupCard = (e: Entry) => {
    const { group, sections } = e.group!;
    const lines = sections.reduce((n, p) => n + poemLineCount(p.lines.length, p.continues), 0);
    return h(
      'a',
      { class: 'card', href: `#/group/${e.id}` },
      h('div', { class: 'title' }, e.title),
      h('div', { class: 'muted' }, [e.author, choice === 'all' && e.folderId && folderNames.get(e.folderId)].filter(Boolean).join(' · ')),
      h('div', { class: 'muted' }, `${sections.length} sections · ${lines} lines · ${groupStatus(group, sections)}`),
      sort === 'stale' && h('div', { class: 'muted' }, e.lastTested ? `Least recently tested section: ${e.lastTested}` : 'A section was never tested'),
      sort === 'passed' && h('div', { class: 'muted' }, e.lastPassed ? `Least recently passed section: ${e.lastPassed}` : 'A section was never passed'),
    );
  };

  const render = () => {
    const offerCards = offers.map(offerCard);
    if (entries.length === 0) {
      mount(listEl, h('div', { class: 'empty' }, 'No poems yet. Tap “Add poem” to begin.'));
      return;
    }
    const shown = entries.filter((p) => inFolder(p, choice, folderIds));
    if (shown.length === 0) {
      mount(listEl, ...offerCards, h('div', { class: 'empty' }, choice === 'unfiled' ? 'No unfiled poems.' : 'No poems in this folder yet.'));
      return;
    }
    mount(
      listEl,
      ...offerCards,
      ...sortEntries(shown, sort, seed).map((e) => {
        if (e.group) return groupCard(e);
        const p = e.poem!;
        return h(
          'a',
          { class: 'card', href: `#/poem/${p.id}` },
          h('div', { class: 'title' }, p.title),
          h(
            'div',
            { class: 'muted' },
            // in All poems, also say which folder each poem is in
            [p.author, choice === 'all' && p.folderId && folderNames.get(p.folderId)].filter(Boolean).join(' · '),
          ),
          h(
            'div',
            { class: 'muted' },
            p.lastTested
              ? `Last tested ${p.lastTested} · ${
                  p.passStreak ? `passed, ${p.passStreak} in a row` : `${p.lastFirstPassMisses} of ${p.lines.length} ${hasParts(p.continues) ? 'practice ' : ''}lines missed`
                }`
              : `Never tested · ${linesText(poemLineCount(p.lines.length, p.continues), p.lines.length)}`,
          ),
          sort === 'passed' &&
            h('div', { class: 'muted' }, p.lastPassed ? `Last passed ${p.lastPassed}` : 'Never passed'),
        );
      }),
    );
  };

  // A name box with Save and Cancel, for a new folder or a rename.
  const nameEditor = (initial: string, onSave: (name: string) => Promise<void>) => {
    const input = h('input', { type: 'text', placeholder: 'Folder name', autocomplete: 'off', 'aria-label': 'Folder name' });
    input.value = initial;
    const save = async () => {
      const name = input.value.trim();
      if (!name) return;
      await onSave(name);
      reload();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void save();
      if (e.key === 'Escape') renderFolderBar();
    });
    mount(
      folderBar,
      h(
        'div',
        { class: 'row' },
        input,
        h('button', { class: 'primary', onclick: () => void save() }, 'Save'),
        h('button', { onclick: () => renderFolderBar() }, 'Cancel'),
      ),
    );
    input.focus();
  };

  const renderFolderBar = () => {
    const NEW = '__new';
    const select = h(
      'select',
      {
        'aria-label': 'Folder',
        onchange: () => {
          if (select.value !== NEW) {
            choice = select.value;
            localStorage.setItem('folder', choice);
            renderFolderBar();
            render();
            return;
          }
          nameEditor('', async (name) => {
            const folder = { id: newId(), name };
            await saveFolder(folder);
            localStorage.setItem('folder', folder.id);
          });
        },
      },
      h('option', { value: 'all', selected: choice === 'all' }, `All poems (${entries.length})`),
      ...byName(folders).map((f) => h('option', { value: f.id, selected: choice === f.id }, `${f.name} (${count(f.id)})`)),
      folders.length > 0 && h('option', { value: 'unfiled', selected: choice === 'unfiled' }, `Unfiled (${count('unfiled')})`),
      h('option', { value: NEW }, 'New folder…'),
    );
    const current = folders.find((f) => f.id === choice);
    mount(
      folderBar,
      h(
        'div',
        { class: 'row' },
        select,
        current && h('button', { onclick: () => nameEditor(current.name, (name) => saveFolder({ ...current, name })) }, 'Rename'),
        current &&
          h(
            'button',
            {
              class: 'danger',
              onclick: async () => {
                const n = count(current.id);
                const moved = n ? ` Its ${n} poem${n === 1 ? '' : 's'} will move to Unfiled.` : '';
                if (!confirm(`Delete the folder “${current.name}”?${moved}`)) return;
                await deleteFolder(current.id);
                localStorage.setItem('folder', 'all');
                reload();
              },
            },
            'Delete',
          ),
      ),
    );
  };

  // A new random order each time you pick Random or tap Shuffle; otherwise it stays put.
  const reshuffle = () => {
    seed = newSeed();
    localStorage.setItem('shuffleSeed', seed);
  };
  const shuffleButton = h(
    'button',
    {
      onclick: () => {
        reshuffle();
        render();
      },
    },
    'Shuffle',
  );
  const showShuffle = () => (shuffleButton.style.display = sort === 'random' ? '' : 'none');
  const sortSelect = h(
    'select',
    {
      'aria-label': 'Sort',
      onchange: () => {
        sort = sortSelect.value as Sort;
        localStorage.setItem('sort', sort);
        if (sort === 'random') reshuffle();
        showShuffle();
        render();
      },
    },
    h('option', { value: 'title', selected: sort === 'title' }, 'Sort: title'),
    h('option', { value: 'author', selected: sort === 'author' }, 'Sort: author'),
    h('option', { value: 'stale', selected: sort === 'stale' }, 'Sort: least recently tested'),
    h('option', { value: 'passed', selected: sort === 'passed' }, 'Sort: least recently passed'),
    h('option', { value: 'random', selected: sort === 'random' }, 'Sort: random'),
  );
  showShuffle();

  const fileInput = h('input', {
    type: 'file',
    accept: 'application/json,.json,text/plain,.txt',
    hidden: true,
    onchange: async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      try {
        await importAll(JSON.parse(await f.text()) as Backup);
        location.reload();
      } catch (e) {
        status.className = 'error';
        status.textContent = `Import failed: ${(e as Error).message}`;
      }
    },
  });

  render();
  renderFolderBar();
  mount(
    root,
    h('div', { class: 'row spread' }, h('h1', {}, 'Poems'), h('a', { class: 'btn primary', href: '#/add' }, 'Add poem')),
    h(
      'div',
      { class: 'row' },
      h(
        'button',
        {
          onclick: async () => {
            status.className = 'muted';
            status.textContent = (await exportBackup()) ?? '';
          },
        },
        'Export backup',
      ),
      h('button', { onclick: () => fileInput.click() }, 'Import backup'),
      fileInput,
    ),
    status,
    folderBar,
    h('div', { class: 'row' }, sortSelect, shuffleButton),
    listEl,
    h('div', { class: 'muted version' }, `Rhapsode version ${__APP_VERSION__}`),
  );
}
