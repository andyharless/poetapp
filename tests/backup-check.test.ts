import { describe, expect, it } from 'vitest';
import { checkBackup, compareBackups } from '../tools/backup-check';
import type { Backup, Poem } from '../src/model';

const poem = (over: Partial<Poem> = {}): Poem => ({
  id: 'p1',
  title: 'Kubla Khan',
  author: 'Samuel Taylor Coleridge',
  lines: ['In Xanadu did Kubla Khan', 'A stately pleasure-dome decree:'],
  breakBefore: [false, false],
  createdAt: '2026-11-19',
  ...over,
});

const backup = (over: Partial<Backup> = {}): Backup => ({
  version: 1,
  folders: [{ id: 'f1', name: 'Lyric' }],
  poems: [poem()],
  lineStats: [],
  attempts: [],
  ...over,
});

const messages = (issues: { level: string; message: string }[], level: string) =>
  issues.filter((i) => i.level === level).map((i) => i.message);

describe('checkBackup', () => {
  it('accepts a valid backup', () => {
    expect(checkBackup(backup())).toEqual([]);
  });

  it('accepts a backup made before folders existed', () => {
    const b: Partial<Backup> = backup();
    delete b.folders;
    expect(checkBackup(b)).toEqual([]);
  });

  it('rejects files that are not backups', () => {
    expect(messages(checkBackup([]), 'error')).toHaveLength(1);
    expect(messages(checkBackup({ version: 2, poems: [], lineStats: [], attempts: [] }), 'error')).toEqual([
      '"version" must be 1.',
    ]);
    expect(messages(checkBackup({ version: 1, poems: [] }), 'error')).toHaveLength(2);
  });

  it('checks divided lines and first line numbers', () => {
    expect(checkBackup(backup({ poems: [poem({ continues: [false, true], firstLine: 390 })] }))).toEqual([]);
    expect(checkBackup(backup({ poems: [poem({ firstLine: -3 })] }))).toEqual([]);
    expect(messages(checkBackup(backup({ poems: [poem({ continues: [true] })] })), 'error')[0]).toMatch(/"continues" must be an array of 2/);
    expect(messages(checkBackup(backup({ poems: [poem({ continues: [true, false] })] })), 'warning')[0]).toMatch(/first line should be false/);
    expect(messages(checkBackup(backup({ poems: [poem({ firstLine: 0 })] })), 'error')[0]).toMatch(/"firstLine" must be a whole number/);
    const g = { id: 'g1', title: 'Iliad 6', author: 'Homer', createdAt: '2026-11-19', firstLine: 1.5 };
    expect(messages(checkBackup(backup({ groups: [g], poems: [poem({ groupId: 'g1', groupOrder: 1 })] })), 'error')[0]).toMatch(/Group "Iliad 6": "firstLine"/);
  });

  it('checks section names', () => {
    const g = { id: 'g1', title: 'Iliad 6', author: 'Homer', createdAt: '2026-11-19' };
    expect(checkBackup(backup({ groups: [g], poems: [poem({ groupId: 'g1', groupOrder: 1, sectionName: 'Hector' })] }))).toEqual([]);
    expect(messages(checkBackup(backup({ groups: [g], poems: [poem({ groupId: 'g1', groupOrder: 1, sectionName: ' ' })] })), 'error')[0]).toMatch(/"sectionName" must be/);
    expect(messages(checkBackup(backup({ poems: [poem({ sectionName: 'Hector' })] })), 'warning')[0]).toMatch(/isn't in a group/);
    const before = backup({ groups: [g], poems: [poem({ groupId: 'g1', groupOrder: 1 })] });
    const after = backup({ groups: [g], poems: [poem({ groupId: 'g1', groupOrder: 1, sectionName: 'Hector' })] });
    expect(compareBackups(before, after).changes).toContain('Name "Kubla Khan" "Hector".');
  });

  it('requires breakBefore to match lines', () => {
    const errors = messages(checkBackup(backup({ poems: [poem({ breakBefore: [false] })] })), 'error');
    expect(errors).toEqual(['"Kubla Khan": "breakBefore" must be an array of 2 true/false values, one per line.']);
  });

  it('rejects blank lines and lines with line breaks', () => {
    const b = backup({ poems: [poem({ lines: ['one', ''], breakBefore: [false, false] })] });
    expect(messages(checkBackup(b), 'error')).toHaveLength(1);
    const c = backup({ poems: [poem({ lines: ['one\ntwo'], breakBefore: [false] })] });
    expect(messages(checkBackup(c), 'error')).toEqual(['"Kubla Khan", line 1: a line must not contain a line break.']);
  });

  it('rejects duplicate ids and missing fields', () => {
    const b = backup({ poems: [poem(), poem({ title: '' })] });
    expect(messages(checkBackup(b), 'error')).toEqual([
      'Poem id "p1" is used more than once.',
      'poem "p1" needs a non-empty "title".',
    ]);
    expect(messages(checkBackup(backup({ poems: [poem({ createdAt: '19 Nov 2026' })] })), 'error')).toHaveLength(1);
  });

  it('warns about unknown folders and records for missing poems', () => {
    const b = backup({
      poems: [poem({ folderId: 'nope' })],
      lineStats: [{ poemId: 'gone', lineIndex: 0, missCount: 0, testCount: 1 }],
    });
    expect(checkBackup(b)).toEqual([
      { level: 'warning', message: `"Kubla Khan": folder "nope" isn't in "folders", so it will show as Unfiled.` },
      { level: 'warning', message: '1 "lineStats" entries belong to no poem in the file; import skips them.' },
    ]);
  });

  it('checks provenance', () => {
    const provenance = { added: '2026-12-02', base: 'a', versions: [{ id: 'a', source: 'x' }] };
    expect(checkBackup(backup({ poems: [poem({ provenance })] }))).toEqual([]);
    const bad = backup({ poems: [poem({ provenance: { ...provenance, versions: [{}] } as never })] });
    expect(messages(checkBackup(bad), 'error')).toHaveLength(1);
  });

  it('rejects line records past the end of the poem', () => {
    const b = backup({ lineStats: [{ poemId: 'p1', lineIndex: 2, missCount: 0, testCount: 1 }] });
    expect(messages(checkBackup(b), 'error')).toHaveLength(1);
  });
});

describe('compareBackups', () => {
  it('lists added folders and poems', () => {
    const edited = backup({
      folders: [{ id: 'f1', name: 'Lyric' }, { id: 'f2', name: 'Elegy' }],
      poems: [poem(), poem({ id: 'p2', title: 'Lycidas', author: 'John Milton', folderId: 'f2' })],
    });
    expect(compareBackups(backup(), edited)).toEqual({
      changes: ['Add folder "Elegy".', 'Add poem "Lycidas" by John Milton (2 lines) to Elegy.'],
      issues: [],
    });
  });

  it('lists moves and renames', () => {
    const edited = backup({ folders: [{ id: 'f1', name: 'Lyrics' }], poems: [poem({ folderId: 'f1' })] });
    expect(compareBackups(backup(), edited).changes).toEqual([
      'Rename folder "Lyric" to "Lyrics".',
      'Move "Kubla Khan" from Unfiled to Lyrics.',
    ]);
  });

  it('warns that deletions are not imported', () => {
    const { changes, issues } = compareBackups(backup(), backup({ folders: [], poems: [] }));
    expect(changes).toEqual([]);
    expect(messages(issues, 'warning')).toHaveLength(2);
  });

  it('allows text changes only for poems without history', () => {
    const edited = backup({ poems: [poem({ lines: ['In Xanadu'], breakBefore: [false] })] });
    expect(compareBackups(backup(), edited)).toEqual({
      changes: ['Replace the text of "Kubla Khan" (now 1 line).'],
      issues: [],
    });
    const stats = [{ poemId: 'p1', lineIndex: 0, missCount: 1, testCount: 2 }];
    const withHistory = compareBackups(backup({ lineStats: stats }), { ...edited, lineStats: stats });
    expect(withHistory.changes).toEqual([]);
    expect(withHistory.issues).toHaveLength(1);
  });

  it('warns about edited practice records', () => {
    const edited = backup({ poems: [poem({ passStreak: 3 })] });
    expect(messages(compareBackups(backup(), edited).issues, 'warning')).toHaveLength(1);
    const newWithRecords = backup({ poems: [poem(), poem({ id: 'p2', lastTested: '2026-11-19' })] });
    expect(messages(compareBackups(backup(), newWithRecords).issues, 'warning')).toHaveLength(1);
  });
});

describe('groups in backups', () => {
  const g = { id: 'g1', title: 'Inferno II', author: 'Dante Alighieri', createdAt: '2026-12-07', folderId: 'f1' };
  const sections = [
    poem({ id: 's1', title: 'Inferno II, lines 1-2', groupId: 'g1', groupOrder: 1 }),
    poem({ id: 's2', title: 'Inferno II, lines 3-4', groupId: 'g1', groupOrder: 2 }),
  ];

  it('accepts groups and their sections', () => {
    expect(checkBackup(backup({ groups: [g], poems: sections }))).toEqual([]);
  });

  it('checks groups and section places', () => {
    expect(messages(checkBackup(backup({ groups: [{ ...g, title: '' }] })), 'error')).toHaveLength(1);
    const twice = [sections[0], { ...sections[1], groupOrder: 1 }];
    expect(messages(checkBackup(backup({ groups: [g], poems: twice })), 'error')).toEqual([
      '"Inferno II, lines 3-4": another section of its group also has "groupOrder" 1.',
    ]);
    expect(messages(checkBackup(backup({ groups: [g], poems: [{ ...sections[0], groupOrder: 0 }] })), 'error')).toHaveLength(1);
    expect(messages(checkBackup(backup({ poems: sections })), 'warning')).toHaveLength(2);
    expect(messages(checkBackup(backup({ groups: [g] })), 'warning')).toEqual([`Group "g1" has no sections in "poems", so it won't show.`]);
  });

  it('checks the whole poem’s record', () => {
    const run = { ...g, lastTested: '2026-12-12', lastFirstPassMisses: 0, lastPassed: '2026-12-12', passStreak: 1 };
    expect(checkBackup(backup({ groups: [run], poems: sections }))).toEqual([]);
    expect(messages(checkBackup(backup({ groups: [{ ...run, lastTested: 'yesterday', passStreak: -1 }], poems: sections })), 'error')).toEqual([
      'Group "Inferno II": "lastTested" must be a date like 2026-11-19.',
      'Group "Inferno II": "passStreak" must be a whole number.',
    ]);
    const before = backup({ groups: [run], poems: sections });
    const after = backup({ groups: [{ ...run, passStreak: 5 }], poems: sections });
    expect(compareBackups(before, after).issues.map((i) => i.message)).toEqual([
      'Practice-record fields of group "Inferno II" changed; the app maintains these, so leave them as exported.',
    ]);
  });

  it('lists group changes', () => {
    const original = backup({ poems: sections.map(({ groupId: _g, groupOrder: _o, ...p }) => p) });
    const edited = backup({ groups: [g], poems: sections });
    expect(compareBackups(original, edited).changes).toEqual([
      'Add group "Inferno II" to Lyric.',
      'Make "Inferno II, lines 1-2" section 1 of group "g1".',
      'Make "Inferno II, lines 3-4" section 2 of group "g1".',
    ]);
    const renamed = backup({ groups: [{ ...g, title: 'Canto II' }], poems: sections });
    expect(compareBackups(edited, renamed).changes).toEqual(['Retitle group "Inferno II" as "Canto II".']);
    expect(compareBackups(edited, original).issues.map((i) => i.message)).toContain(
      `Group "Inferno II" was removed, but import doesn't delete groups. Ungroup or delete it in the app.`,
    );
  });
});
