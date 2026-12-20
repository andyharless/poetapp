# Rhapsode

A small web app for memorizing poetry line by line and keeping memorized poems fresh. (In ancient Greece,
a *rhapsode* was a professional reciter of epic poetry, performing Homer from memory.)

**Use it:** <https://andyharless.github.io/poetapp/>

It runs in the browser and can be installed on a phone's home screen as a web app (PWA). It works offline,
and there is no account or server: your poems and practice history are stored only on your device.

## How it works

- **Add poems or fragments.** Paste the text or load a `.txt` file. Each line of text is one line to memorize,
  and blank lines mark stanza breaks. Any script works, including Ancient Greek, Cyrillic and right-to-left
  text such as Hebrew. To learn a long line in halves, such as a Greek hexameter, put a bar where it divides
  (`first half | second half`): each half is practiced on its own, and both share the line's number.
  **Halve lines** suggests where (at punctuation or the gap nearest the middle), and **Divide prose** cuts
  prose, which has no lines of its own, into lines of about 50 characters at sentence and clause ends. Both
  work on the selected lines, if any, and you can move the breaks or undo. A passage can start its numbers at
  any line, such as 390. An epigraph at the start of a poem can be numbered below 1: start a 3-line epigraph
  at -3, and it runs -3, -2, -1, with the poem itself starting at line 1 (there's no line 0). You can edit a poem later. Practice history stays
  with lines that are unchanged or edited in place, such as a typo fix.
- **Practice line by line.** The app shows up to five preceding lines (or the title, at the start of the poem,
  or the end of the previous section, at the start of a section) as a cue. You recall the next line, tap **Reveal**, and mark it **Got it** or **Missed**.
- **Review what you missed.** After the run-through, the lines you missed are asked again, repeating until
  you have got each one right. Your results are saved before the review starts, so quitting the review keeps
  them.
- **Drill just the weak spots.** Besides the whole poem, you can practice only the lines missed on the last
  whole-poem run-through, or only the lines missed when last tried (which differs once you have
  drilled some of them). Each line keeps its usual cue. Drills update the lines' history but don't count as a
  run-through of the whole poem.
- **Keep records.** For each poem the app records the last date it was tested, how many lines you missed on the
  first run-through, the last date you *passed* it (a whole run-through with no misses), and how many times in a
  row you have passed it. For each line it counts misses against tests, and it marks the lines missed when
  last tried.
- **Organize long lists.** Put poems in folders, such as "Greek" or "Learning", and view one folder at a time
  or all poems together. Each poem is in at most one folder; poems in none are listed as Unfiled.
- **Choose what to practice.** Sort the list by title, author's surname, least recently tested, least recently
  passed, or randomly (**Shuffle** gives a new random order).
- **Choose between versions.** Printed texts of a poem often differ. Open a versions file (several versions of
  a poem with their sources, such as one an AI assistant made; see below) from **Add poem**. Pick the version
  to start from (the recommended one is preselected), then compare each other version with it, one at a time,
  and keep or use each reading that differs. The AI's notes appear beside the differences. Review the text and
  add the poem; its page lists the sources under **Sources**. Differences only in typography, such as curly
  versus straight apostrophes, are ignored, and so are bars dividing a line; the text uses the plain
  characters and keeps the base version's bars.
- **Split long poems into sections.** When adding a poem from a versions file, list the lines where sections
  start (an AI can propose them in the file). The poem is added as one poem in sections: one row in the poem
  list, with a page listing its sections and suggesting which to practice next. Each section is practiced on
  its own, is titled with its line numbers, such as "Inferno II, lines 1-42", or with its own name, such as
  "Inferno II, Proem", and numbers its lines to match the whole poem. Rename, move, ungroup or delete the whole poem from its page. Sections added before 0.13.0
  can be grouped with one tap, keeping their history. **Practice transitions** drills the first lines of each
  section, cued by the end of the one before, and **Practice whole poem** runs through every section in order;
  a clean whole-poem run passes every section. Quit partway through a whole-poem run to save the sections
  you've finished, each as a run-through of that section.
  **Make sections** splits any poem the same way, and the whole poem's **Edit** moves, joins or splits
  sections; lines keep their history. Sections start on whole lines, never between a line's halves.
- **Name sections.** Give a section a name, such as "I-III" or "Epigraph", on the whole poem's **Edit**, on
  the section's own **Edit**, or in a versions file's section labels. A section keeps its name while its first
  line stays the same.
- **Make group** joins separate poems by the same author as the sections of one poem, keeping their history.
  It ticks the ones whose titles start like the poem you began from, puts them in its best guess at their
  order (line numbers, then numbers or Roman numerals), and lets you move them up and down. A poem titled
  "Ode, II" becomes the section "II" of "Ode".
- **Add sections** on a poem in sections adds separate poems, or another poem in sections with all its
  sections, by the same author. It guesses where each goes from its title, lets you move it, and says when a
  piece's own line numbers don't match where it lands. Every line keeps its history; the poem added in
  sections is removed, and the whole poem's own record starts over, since it's a longer poem.
- **Pair lines as halves.** For lines divided by hand into halves, one per line, this pairs every two lines
  as the halves of one line, keeping each half's history.
- **Duplicate a poem** from its page, for example to make a section of it by hand. The copy has no practice
  records. Adding a poem with the same title and author as another asks you first.
- **Back up.** **Export backup** (at the top of the poem list) saves everything to a JSON file, and **Import
  backup** merges one back in.

## Install

- **iPhone:** open the link above in **Safari**, then choose Share > **Add to Home Screen**.
- **Android:** open the link in **Chrome**, then tap **Install** when offered, or use the ⋮ menu >
  **Add to Home screen**.

Either way it launches full-screen and works offline. Use **Export backup** now and then: the data lives only
on the phone, and the phone can clear web-app storage, for example if you delete the Home Screen icon.

### Using it on a computer

Open the link in a desktop browser such as Chrome; your data is kept between visits. To give it its own
window and launcher entry, click the install icon at the right of Chrome's address bar, or use ⋮ > **Cast,
save and share** > **Install page as app**. The installed app and the browser tab share the same data.

- Data is kept per browser and per browser profile, so Chrome and Firefox on the same computer each have
  their own. Clearing the browser's site data deletes it, and an Incognito window forgets it when closed.
- **Export backup** saves a file to your Downloads folder (on phones and tablets it opens the share sheet).
- In practice, keyboard shortcuts work: **Space** or **Enter** reveals the line, **→** or **G** is Got it,
  **←** or **M** is Missed, and **Esc** quits.

### Moving data between devices

Poems aren't synced between devices. To copy them, **Export backup** on one device and **Import backup** on
the other; importing merges into what is already there.

- **Export** on a phone opens the share sheet, so you can send the backup straight to a cloud storage app.
  On Android the file is named `.txt` instead of `.json`, because Chrome on Android won't share `.json`
  files. The contents are the same, and either kind can be imported.
- **Import on an iPhone:** the file picker opens at iCloud Drive. To use another storage app, tap **Browse**,
  then pick it under **Locations**. If it isn't listed, tap ⋯ > **Edit** there and turn it on. The app must
  support the Files app for this to work.

### Editing a backup outside the app

You can add poems, create folders and sort poems into them by editing an exported backup, by hand or with any
AI assistant, then importing it. [docs/backup-format.md](docs/backup-format.md) describes the format and what
import can and can't change. Before importing, check the edited file against the original export (this needs
Node.js and a copy of this repo):

```sh
npm run check-backup -- edited.json original.json
```

### Gathering versions of a poem with an AI

Printed texts of a poem often differ, and for memorization one wrong word matters. An AI assistant with web
access can collect several versions with their sources and say which to choose, following
[skills/poem-versions/SKILL.md](skills/poem-versions/SKILL.md);
[example-prompt.md](skills/poem-versions/example-prompt.md) shows how to ask, for poems with one text, one text
and some bad copies, or several real versions, and for when you don't know which. Keep the files it writes in
`work/`, which git ignores. It writes a versions file
([docs/versions-format.md](docs/versions-format.md)), which you can check with
`npm run check-versions -- work/kubla-khan.versions.json`. Then, in Rhapsode, tap **Add poem** and choose it under
**Or open a versions file**.

## Develop

Requires Node.js (the deploy workflow uses Node 24).

```sh
npm install
npm run dev        # http://localhost:5173 (also reachable from a phone on the same Wi-Fi)
npm test           # unit tests for the parser, edit remapping, practice-session logic and backup and versions checkers
npm run build      # production build into dist/
```

Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes the site to
GitHub Pages.

Built with Vite, TypeScript (no framework), IndexedDB via `idb`, and `vite-plugin-pwa`. Code map:

| Path | What it holds |
| --- | --- |
| `src/session.ts` | Practice logic: run-through, review queue, cues, results (no DOM) |
| `src/authors.ts` | Guesses an author's surname for sorting |
| `src/shuffle.ts` | The random sort order, which stays put until reshuffled |
| `src/remap.ts` | Moves per-line history to the right lines after an edit |
| `src/parse.ts` | Converts pasted text to lines, stanza breaks and divided lines, and back |
| `src/numbering.ts` | Line numbers from the poem: divided lines, a first line number, pairing halves (no DOM) |
| `src/db.ts` | Storage and backup |
| `src/screens/*` | The screens: list, add/edit, poem detail, group, practice (and the drill it shares with a group's transitions and whole-poem practice), versions (and its sources view) |
| `src/main.ts` | Hash router |
| `tools/backup-check.ts` | Checks an edited backup and compares it with the original (no DOM) |
| `tools/check-backup.ts` | Command-line wrapper: `npm run check-backup` |
| `src/versions.ts` | Versions file types and line-by-line alignment of two versions, ignoring bars |
| `src/compare.ts` | Word-by-word differences and building the chosen text from versions (no DOM) |
| `src/typography.ts` | The table of typographic characters made plain before comparing versions |
| `src/divide.ts` | Suggested divisions: prose into lines, long lines into halves (no DOM) |
| `src/sections.ts` | Splitting a poem into sections titled with their line numbers (no DOM) |
| `src/groups.ts` | Poems in sections: order, line numbers, titles, what to practice next, grouping offers (no DOM) |
| `src/reshape.ts` | Making and reshaping sections, moving each line's history with it (no DOM) |
| `tools/versions-check.ts` | Checks a versions file and summarizes it (no DOM) |
| `tools/check-versions.ts` | Command-line wrapper: `npm run check-versions` |
| `skills/poem-versions/` | Instructions for an AI gathering versions of a poem |

## Later

- A real iOS app through TestFlight. This needs the Apple Developer Program ($99/yr): wrap this build with
  Capacitor, build the signed `.ipa` on a cloud Mac (Expo EAS, Codemagic or GitHub Actions macOS runners), and
  upload it to App Store Connect. TestFlight builds expire after 90 days.

What changed and when is in [CHANGELOG.md](CHANGELOG.md). The steps used to set up this repo and GitHub Pages the first time are in [docs/setup-notes.md](docs/setup-notes.md).
