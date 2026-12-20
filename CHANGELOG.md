# Changelog

Changes to Rhapsode that users can see, newest first. The git history has the details.

Versions are numbered *major.minor.patch*: the middle number goes up for new features, the last for fixes
and small changes. The version is shown at the bottom of the poem list. (Versions before 0.6.1 were numbered
afterwards; those deploys showed a date and commit instead.)

## 0.22.1 — 2026-12-20

- **More example prompts for gathering versions.** The examples for asking an AI to gather versions of a poem
  now cover more than poems with rival texts, like Dante. A general prompt asks the AI to find out first
  whether a poem has one text, one good text with copies that have typos, or real versions, and report what it
  found. Other examples cover a poem with one text, checking a copy you typed, an author's revisions, old and
  modern spelling, poems the poet never published, and traditional ballads.
- The AI instructions now say that one version is a normal result, that copies of one text count as one
  version, and never to make up a variant.

## 0.22.0 — 2026-12-16

- **Epigraphs before line 1.** A poem's first line number can be below 1, so an epigraph keeps the poem's
  own numbering: start a 3-line epigraph at -3 and it runs -3, -2, -1, with the poem starting at line 1.
  There's no line 0. This works for a single poem and for a poem in sections, where an epigraph section is
  titled with its numbers, such as "lines -3 to -1", or with a name such as Epigraph.
- The **First line number** box now opens the full keyboard on a phone, since the number pad may have no
  minus sign. A typographic minus (−) works too.

## 0.21.0 — 2026-12-15

- **Divide prose and long lines.** Under the text on Add, Edit and a versions file's review, **Divide prose**
  cuts prose into lines of about 50 characters (you can change the number), at the end of a sentence or clause
  where one is near. **Halve lines** puts a bar in each line at the punctuation or gap nearest its middle.
  Select some lines first to divide only those, as for a prose passage in a poem. You can move the breaks in
  the text, or undo.
- **Versions files can divide lines.** Comparing versions ignores bars, so a version with its long lines in
  halves matches one without, and the text you choose keeps the base version's bars. Line numbers in a
  versions file count a divided line once, and section starts now count poem lines in a text with halves. The
  AI instructions say how to add bars and divide prose when you ask.

## 0.20.0 — 2026-12-15

- **Add sections to a poem in sections.** **Add sections** on its page lets you tick separate poems, or
  another poem in sections, by the same author and put them in order. A newly ticked piece goes where its
  title suggests (by line numbers, or a number or Roman numeral), and you can move it up or down. The list
  shows the lines each piece will have, and says when a piece's own numbers start somewhere else, so you can
  check that the pieces join up.
- Every section keeps its practice history and its name; a separate poem takes its name from its title, as
  with **Make group**. A poem in sections that you add is merged in and no longer listed on its own. The poem
  you added to keeps its title and sources, and its whole-poem record starts over, since it's now a longer
  poem.

## 0.19.0 — 2026-12-15

- **Name sections.** A section of a poem in sections can have its own name, such as "I-III" or "Epigraph",
  and is then titled "Inferno II, Epigraph" in place of its line numbers. Name sections on the whole poem's
  **Edit**, where each section in the preview has a name box, or on the section's own **Edit**. On the whole
  poem's page, a named section shows its name, with its lines beside it, and the practice button says
  "Practice Epigraph".
- **Names stay with their first line.** When you move a break, join or split sections, a section keeps its
  name only if it still starts on the same line; the preview says which names aren't kept.
- **Names from versions files.** A versions file's section labels now name the sections.
- **Make group** is on any poem with another poem by the same author not in a group. It ticks the poems whose
  titles start like this one, guesses their order from the line numbers in their titles, then from a number
  or Roman numeral after the poem's title, and lets you move them up and down before saving. Each section
  takes its name from its old title, so "Ode, II" becomes section "II" of "Ode".
- Ungrouping keeps each section's title, name included.

## 0.18.0 — 2026-12-15

- **Learn a long line in halves.** In a poem's text, put a bar where a long line divides:
  `first half | second half`. You practice each half on its own, but both share the line's number. On the
  poem's page the second half is indented under the first, the practice banner says "Line 23, second half",
  and the list of misses shows "23b". **Edit** shows the line back with its bar.
- **Line numbers follow the poem.** Section titles, the poem's page, the practice banners and the list of
  misses now count lines of the poem, so a divided line counts once. Counts of what you practiced, such as
  "3 of 100 lines missed", still count each half.
- **Start the numbers at any line.** **First line number** on a poem's **Edit**, or on the whole poem's
  **Edit** for a poem in sections, numbers a passage from where it starts, such as line 390. Section titles
  follow. The offer to group older sections now also finds passages that don't start at line 1.
- **Pair lines as halves.** For a poem whose long lines you divided by hand, one half per line, this button on
  its page (or on the whole poem's page, for a poem in sections) pairs every two lines as the halves of one
  line. Each half keeps its practice history.
- **Sections start at lines** takes the poem's own line numbers, and a section always starts at the beginning
  of a line, never between its halves.
- Ungrouping a poem in sections keeps each section's line numbers, and so does duplicating a section.

## 0.17.0 — 2026-12-15

- **Stop a whole-poem run partway.** On a poem in sections, **Quit** during **Practice whole poem** now asks
  whether to save the sections you've finished. Each finished section counts as a run-through of it, as if
  you'd practiced it on its own. The section you're in, the ones after it and the whole poem's own record stay
  as they were. **Keep going** goes back to the run, and **Stop without saving** leaves as before.
- **Quitting the review keeps your results.** In any practice, the results are saved as soon as every line
  has had its first try, since only the first try counts. Quitting during the review of missed lines no longer
  throws the run away.

## 0.16.1 — 2026-12-13

- **Sections start at lines** now opens the full keyboard on iPhone, so you can type commas between the
  numbers and make any number of sections. (The number pad had no comma.)

## 0.16.0 — 2026-12-13

- **Make sections** on any poem's page splits it into one poem in sections: list the lines where sections
  start, as when adding from a versions file. Each line keeps its practice history, and the poem's past
  run-throughs count for each section and become the whole poem's record.
- **Edit** on a poem in sections now has the same **Sections start at lines** box. Change a number to move a
  break, take one out to join two sections, or add one to split a section. A preview lists the sections it
  will make. Lines keep their history wherever they go; a past run-through still counts for a section only if
  it included every line the section has now, and otherwise counts as practice of the lines it asked.
- On a section's page, the main button now reads **Practice this section**.

## 0.15.0 — 2026-12-12

- **Practice whole poem** on a poem in sections runs through every line in order, with the usual cue running
  across the section breaks. The missed lines are reviewed at the end as usual, whichever section they're in.
- A whole-poem run counts as a run-through of each section, so a clean run passes every section and adds to
  its streak. The whole poem also keeps its own record, shown on its page: last tested, last passed and its
  streak of clean whole-poem runs.
- You can practice the whole poem at any time. While some sections haven't passed yet, its page
  says how many.
- Once every section has passed, the poem list shows the whole poem's record in place of "3 of 3 sections
  passed".

## 0.14.0 — 2026-12-12

- **Cues across section breaks.** When you practice a section after the first, its opening lines are cued by
  the last two lines of the previous section, shown dimmed, instead of by the title. The first section is
  still cued by the title.
- **Practice transitions** on a poem in sections asks the first line or two of each section, cued by the end
  of the section before. Like a missed-lines drill, it updates the lines' history but doesn't count as a
  run-through of any section.
- The list of lines missed at the end of practicing a section numbers them as in the whole poem.

## 0.13.0 — 2026-12-12

- **Long poems in sections are one poem.** Adding a poem from a versions file with **Sections start at lines**
  now adds it as one poem in sections. The poem list shows it as one row, such as "Inferno II · 3 sections ·
  128 lines · 2 of 3 sections passed", and its page lists the sections with their line numbers and records.
  Each section is still practiced on its own, with its own history.
- The poem's page suggests which section to practice next: the first not passed yet, otherwise the one passed
  longest ago.
- A section's page links back to the whole poem and to the previous and next sections. Its line numbers follow
  on from the sections before it, so adding a line to one section renumbers the later ones, and their titles
  follow.
- **Edit** on the whole poem's page renames it, changes its author or moves it to another folder; every
  section follows. **Ungroup** makes the sections separate poems again, and **Delete poem** deletes every
  section. **Delete section** on a section's page deletes just that one.
- Sections added with 0.12.0 can be grouped with one tap: the poem list asks "Group the 3 sections of
  Inferno II?" They keep their practice history. **Make group** on such a section's page lets you pick the
  sections yourself.
- Sorting by least recently tested or passed puts a poem in sections where its most neglected section would
  go. Folder counts count it once.
- Backups include the poems in sections. Older backups still import.

## 0.12.0 — 2026-12-07

- **Sections for long poems.** When you add a poem from a versions file, **Sections start at lines** lists
  where to split it, filled in from the file if the AI proposed sections. Each section is added as its own
  poem titled with its line numbers, such as "Inferno II, lines 1-42".
- Versions that differ only in typography, such as curly versus straight apostrophes, now count as the same.
  The text you add uses the plain characters.
- A poem's page numbers every fifth line. A section's numbers continue from the whole poem's.
- **Duplicate** on a poem's page makes a copy to edit, without practice records.
- Adding a poem, or saving one, with the same title and author as another poem asks you first.

## 0.11.0 — 2026-12-02

- **Open a versions file** from **Add poem** to choose between versions of a poem, such as several editions an
  AI assistant found with their sources. Pick the version to start from (the recommended one is preselected),
  then compare each other version with it, one at a time: differing words are highlighted, the AI's notes
  appear beside them, and you keep or use each reading. Review the text, correct it if needed, and add the
  poem. The folder named in the file is created if you don't have it.
- A poem added this way lists its sources and the AI's notes under **Sources** on its page.

## 0.10.0 — 2026-10-04

- **Sort: random** lists poems in a random order, to vary which ones you practice. The order stays the same
  when you come back to the list; tap **Shuffle** (next to the sort menu) or pick **Sort: random** again for a
  new one.
- **Export backup** and **Import backup** are now at the top of the poem list instead of the bottom.

## 0.9.1 — 2026-10-03

- **Sort: author** puts poets known by their first name under that name: Dante Alighieri under D,
  Michelangelo Buonarroti under M, and Leonardo da Vinci under L.

## 0.9.0 — 2026-10-03

- **Sort: author** lists poems by the author's surname, such as Eliot for "T. S. Eliot", then by title.
  A name written "Eliot, T. S." sorts by the part before the comma; "Jr." and the like are skipped, and
  lowercase particles stay with the surname ("de la Mare" sorts under D). Poems with no author come last.

## 0.8.0 — 2026-10-02

- **Folders** divide the poem list into parts. Choose a folder (or **All poems**) above the sort menu;
  **New folder…** creates one, and **Rename** and **Delete** appear while a folder is selected. Deleting a
  folder moves its poems to **Unfiled** and never deletes poems. Pick a poem's folder when adding or editing
  it; a new poem goes into the folder you're viewing. In **All poems**, each poem shows its folder. Backups
  include folders, and older backups still import.

## 0.7.0 — 2026-10-02

- Each poem keeps a **pass streak**: how many whole-poem run-throughs in a row, up to the latest, had no
  misses. The poem list shows it as "passed, 3 in a row" when the last run-through was a pass, and the poem
  page as "3 passes in a row" next to the last passed date. Missed-line drills don't affect it. Streaks for
  existing poems are worked out from their practice history.

## 0.6.2 — 2026-10-01

- The version at the bottom of the poem list includes the date of the release, as in
  "Rhapsode version 0.6.2 · 20261001".

## 0.6.1 — 2026-10-01

- The bottom of the poem list shows a version number, such as "Rhapsode version 0.6.1", instead of a date
  and commit code.

## 0.6.0 — 2026-10-01

- On a computer, **Export backup** saves a file to Downloads instead of opening the system share window.
- Keyboard shortcuts for practice on a computer: **Space** or **Enter** to reveal, **→** or **G** for Got
  it, **←** or **M** for Missed, **Esc** to quit. A hint below the buttons lists them.
- The README explains using the app in a desktop browser.

## 0.5.0 — 2026-10-01

- When a new version has downloaded, a banner says **A new version of Rhapsode is ready** with a **Reload**
  button, instead of the update appearing only on a later launch. The app also checks for updates each time
  you return to it.

## 0.4.1 — 2026-10-01

- Fixed **Export backup** on Android, which still saved a `.json` file to Downloads. It now shares the `.txt`
  version first there, and tries the other kind if one is refused. If sharing fails entirely, it says why
  below the buttons.
- The bottom of the poem list shows which version is running, so you can tell whether a phone has picked up
  the latest update.

## 0.4.0 — 2026-10-01

- On Android, **Export backup** now opens the share sheet (so it can go straight to a cloud storage app)
  instead of only saving to Downloads. The backup is shared as a `.txt` file there, because Chrome on Android
  won't share `.json` files. **Import backup** accepts both `.json` and `.txt` backups.
- The README explains installing on Android and moving backups between phones.

## 0.3.2 — 2026-10-01

- Reworded the third practice option to **Practice lines missed when last tried**, and the matching note
  on the poem page, so "their last try" can't be read as referring to the user.

## 0.3.1 — 2026-10-01

- Each line is now cued by up to **five** preceding lines instead of four, so a four-line refrain doesn't
  leave the cue ambiguous.

## 0.3.0 — 2026-09-27

- **Practice missed lines** now asks every line missed on the most recent whole-poem run-through. Drilling
  those lines doesn't change the set; only the next whole-poem run-through does.
- A third option, **Practice lines missed on their last try**, asks only the lines you haven't got right
  since. It appears when that set differs from the run-through set.

## 0.2.0 — 2026-09-26

- Renamed the app from Poet to **Rhapsode**. Existing data is kept. To update the name under the Home Screen
  icon, export a backup and add the app to the Home Screen again.
- Each line is cued by up to **four** preceding lines instead of two, with stanza breaks shown.
- Poems can be **edited** after they are added. Practice history stays with lines that are unchanged or edited
  in place.
- **Practice missed lines** asks only the lines missed on their last try.
- The poem list can be sorted by **least recently passed**. A pass is a whole run-through with no misses. The
  last passed date is filled in from earlier practice history.
- The poem page shows the last passed date and marks the lines missed on their last try.
- The README was rewritten for readers on GitHub.

## 0.1.0 — 2026-09-20

- First version (as "Poet"): add poems by pasting or from a `.txt` file, practice line by line with a
  two-line cue, review missed lines until each is right, per-line miss history, last-tested date and
  first-run-through misses, sort by title or least recently tested, and JSON backup. Published to GitHub
  Pages as an installable web app.
