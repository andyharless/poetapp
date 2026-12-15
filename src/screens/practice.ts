import { getAttempts, getGroup, getLineStats, getPoem, listPoems, saveGroupRun, saveResult } from '../db';
import { BREAK_CUE_LINES, combine, finishedSections, locate, poemLabels, sectionLabels, perSection, recordRun, sectionRuns, sectionsOf, transitionLines } from '../groups';
import { today } from '../model';
import { labelText, labels, lineName } from '../numbering';
import { allLines, applyResult, createSession, cueLines, lastRunMisses, recentlyMissed, type Session } from '../session';
import { drill } from './drill';

// Which lines to practice: the whole poem, the lines missed on the last whole-poem
// run-through, or the lines missed on their own last try (which drills also update).
export type PracticeMode = 'whole' | 'run' | 'missed';

export async function practiceScreen(root: HTMLElement, id: string, mode: PracticeMode = 'whole') {
  const poem = await getPoem(id);
  if (!poem) {
    location.hash = '#/';
    return;
  }

  const lines =
    mode === 'run'
      ? lastRunMisses(poem, await getAttempts(id))
      : mode === 'missed'
        ? recentlyMissed(poem, await getLineStats(id))
        : allLines(poem.lines.length);
  const missedOnly = mode !== 'whole';
  if (lines.length === 0) {
    location.hash = `#/poem/${id}`;
    return;
  }

  // In a section after the first, the end of the previous section takes the title's place in the cue.
  const group = poem.groupId ? await getGroup(poem.groupId) : undefined;
  const sections = group ? sectionsOf(group.id, await listPoems()) : [];
  const place = sections.findIndex((p) => p.id === id);
  const previous = place > 0 ? sections[place - 1].lines.slice(-BREAK_CUE_LINES) : undefined;
  const labels = group && place >= 0 ? sectionLabels(sections, group.firstLine)[place] : poemLabels(poem);
  // "Line 5 of 50" while numbers and places agree; otherwise the line's own number and how far you are
  const plain = labels.every((l, i) => l.n === i + 1);

  drill(root, {
    heading: poem.title,
    lines: poem.lines,
    breakBefore: poem.breakBefore,
    asked: lines,
    back: `#/poem/${id}`,
    what: (n) => (missedOnly ? `previously missed line${n === 1 ? '' : 's'}` : 'lines'),
    banner: (line, s) =>
      missedOnly
        ? `Missed line ${s.pos + 1} of ${s.lines.length} (${lineName(labels[line]).toLowerCase()})`
        : plain
          ? `Line ${line + 1} of ${poem.lines.length}`
          : `${lineName(labels[line])} · ${line + 1} of ${poem.lines.length}`,
    cue: cueLines,
    // near the start, the title (or the previous section's end) comes before the cue lines
    lead: (line) =>
      cueLines(line).length < line ? {} : previous ? { previous } : { title: `${poem.title}${poem.author ? ` — ${poem.author}` : ''}` },
    number: (line) => labelText(labels[line]),
    save: async (s) => {
      const r = applyResult(poem, s, await getLineStats(id), today());
      await saveResult(r.poem, r.lineStats, r.attempt);
    },
  });
}

// A group's transitions drill: the first line or two of each section after the first, cued by the end of the
// section before. It counts like a missed-lines drill for each section: line history updates, but run-throughs
// and pass streaks don't.
export async function transitionsScreen(root: HTMLElement, groupId: string) {
  const group = await getGroup(groupId);
  const sections = group ? sectionsOf(groupId, await listPoems()) : [];
  const asked = transitionLines(sections);
  if (!group || asked.length === 0) {
    location.hash = group ? `#/group/${groupId}` : '#/';
    return;
  }
  const text = combine(sections);
  const at = (line: number) => locate(text.starts, line);
  const all = labels(text.lines.length, { continues: text.continues, firstLine: group.firstLine });
  // cue lines come from the line's own section; the previous section's end comes before them
  const cue = (line: number) => cueLines(at(line).line).map((i) => text.starts[at(line).section] + i);

  // Results go to each section as a drill of the lines asked there.
  const save = async (s: Session) => {
    const date = today();
    const lines = perSection(text.starts, s.lines);
    const misses = perSection(text.starts, s.firstPassMisses);
    for (const [i, poem] of sections.entries()) {
      if (lines[i].length === 0) continue;
      const mine: Session = { ...createSession(lines[i]), phase: 'done', firstPassMisses: misses[i] };
      const r = applyResult(poem, mine, await getLineStats(poem.id), date, true);
      await saveResult(r.poem, r.lineStats, r.attempt);
    }
  };

  drill(root, {
    heading: `${group.title}: transitions`,
    lines: text.lines,
    breakBefore: text.breakBefore,
    asked,
    back: `#/group/${groupId}`,
    what: (n) => `line${n === 1 ? '' : 's'} after a section break`,
    banner: (line) => `Section ${at(line).section + 1} of ${sections.length}, ${lineName(all[line]).toLowerCase()}`,
    cue,
    lead: (line) => ({ previous: sections[at(line).section - 1].lines.slice(-BREAK_CUE_LINES) }),
    number: (line) => labelText(all[line]),
    save,
  });
}

// A whole-poem run-through of a group: every section in order, with the usual cue running across the breaks.
// Each section gets the result as a run-through of its own, so a clean run passes every section, and the
// group keeps its own record.
export async function wholePoemScreen(root: HTMLElement, groupId: string) {
  const group = await getGroup(groupId);
  const sections = group ? sectionsOf(groupId, await listPoems()) : [];
  const text = combine(sections);
  if (!group || text.lines.length === 0) {
    location.hash = group ? `#/group/${groupId}` : '#/';
    return;
  }
  const at = (line: number) => locate(text.starts, line);
  const all = labels(text.lines.length, { continues: text.continues, firstLine: group.firstLine });
  const plain = all.every((l, i) => l.n === i + 1);

  const save = async (s: Session) => {
    const date = today();
    const runs = sectionRuns(sections, text.starts, s.firstPassMisses);
    const results = [];
    for (const [i, poem] of sections.entries()) results.push(applyResult(poem, runs[i], await getLineStats(poem.id), date, false));
    await saveGroupRun(recordRun(group, s.firstPassMisses.length, date), results);
  };

  // Stopping partway: each section you've finished counts as a run-through of it. The one you're in, those
  // after it and the whole poem's own record stay as they were.
  const stopEarly = (s: Session) => {
    const done = finishedSections(sections, text.starts, s.pos);
    if (done.length === 0) return undefined;
    return {
      offer: `You’ve finished ${done.length} of ${sections.length} sections. Saving counts ${
        done.length === 1 ? 'it' : 'each one'
      } as a run-through of that section. The section you’re in now, the ones after it and the whole poem’s record stay as they were.`,
      save: async () => {
        const date = today();
        const runs = sectionRuns(sections, text.starts, s.firstPassMisses);
        const results = [];
        for (const i of done) results.push(applyResult(sections[i], runs[i], await getLineStats(sections[i].id), date, false));
        await saveGroupRun(group, results);
      },
    };
  };

  drill(root, {
    heading: group.title,
    lines: text.lines,
    breakBefore: text.breakBefore,
    asked: allLines(text.lines.length),
    back: `#/group/${groupId}`,
    what: () => 'lines',
    banner: (line) =>
      `${plain ? `Line ${line + 1} of ${text.lines.length}` : `${lineName(all[line])} · ${line + 1} of ${text.lines.length}`} · section ${
        at(line).section + 1
      } of ${sections.length}`,
    cue: cueLines,
    lead: (line) => (cueLines(line).length < line ? {} : { title: `${group.title}${group.author ? ` — ${group.author}` : ''}` }),
    number: (line) => labelText(all[line]),
    save,
    stopEarly,
  });
}
