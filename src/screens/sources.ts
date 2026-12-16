import { h } from '../dom';
import { rangeText } from '../numbering';
import type { Provenance } from '../model';
import type { PoemVersion, VersionFlag } from '../versions';

// Pieces shared by the versions screen and a poem's Sources: a version's source, a flag, "More".

const KINDS: Record<string, string> = {
  'likely-error': 'Likely error',
  revision: 'Revision',
  editorial: 'Editorial',
  uncertain: 'Uncertain',
};

export function more(detail: string | undefined) {
  return detail ? h('details', { class: 'more' }, h('summary', {}, 'More'), h('div', { class: 'detail' }, detail)) : null;
}

export function versionLabel(v: Omit<PoemVersion, 'text'>) {
  return `${v.id}: ${v.source}${v.published ? ` (${v.published})` : ''}`;
}

// Where a version came from: the link, the retrieval date, the notes and any detail.
export function versionInfo(v: Omit<PoemVersion, 'text'>) {
  return h(
    'div',
    { class: 'version-info' },
    v.url ? h('div', {}, h('a', { href: v.url, target: '_blank', rel: 'noopener' }, v.url)) : null,
    v.retrieved ? h('div', { class: 'muted' }, `Retrieved ${v.retrieved}`) : null,
    v.notes ? h('div', {}, v.notes) : null,
    more(v.detail),
  );
}

export function flagView(f: VersionFlag, showWhere: boolean, ...extra: (Node | null)[]) {
  return h(
    'div',
    { class: 'flag' },
    h(
      'div',
      {},
      showWhere ? h('span', { class: 'muted' }, `${f.version}, line ${f.line}, “${f.quote}”: `) : null,
      h('strong', {}, KINDS[f.kind] ?? f.kind),
      `. ${f.note}`,
      f.suggest !== undefined ? ` Suggests “${f.suggest}”.` : '',
    ),
    more(f.detail),
    ...extra,
  );
}

// A poem's sources, shown on its page.
export function provenanceView(p: Provenance) {
  const accepted = p.accepted ?? [];
  const flags = p.flags ?? [];
  const corrected = new Set(p.corrected ?? []);
  const how = [
    `Added ${p.added}${p.file ? ` from ${p.file}` : ''}, based on version ${p.base}`,
    p.section ? `lines ${rangeText(p.section.first, p.section.last)} of the chosen text` : '',
    accepted.length ? `with ${accepted.map((a) => `${a.version}’s reading at line ${a.line}`).join(', ')}` : '',
    corrected.size ? `${corrected.size} suggested correction${corrected.size === 1 ? '' : 's'}` : '',
    p.edited ? 'edited by hand' : '',
  ].filter(Boolean);
  return h(
    'details',
    { class: 'sources' },
    h('summary', {}, 'Sources'),
    h('div', { class: 'muted' }, how.join('; ') + '.'),
    p.recommendation
      ? h('div', { class: 'card' }, h('strong', {}, `Recommended: ${p.recommendation.base}. `), p.recommendation.summary, more(p.recommendation.detail))
      : null,
    ...p.versions.map((v) => h('div', { class: 'card' }, h('div', { class: 'title' }, versionLabel(v)), versionInfo(v))),
    flags.length ? h('h2', {}, 'Notes on the versions') : null,
    ...flags.map((f, i) => flagView(f, true, corrected.has(i) ? h('div', { class: 'muted' }, 'Suggestion used.') : null)),
  );
}
