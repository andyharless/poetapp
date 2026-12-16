# Rhapsode backup format

How to read and edit a Rhapsode backup file, for people and for AI assistants. Any AI that can read and
write files can follow it; nothing here depends on a particular one.

Rhapsode keeps all its data on the device. **Export backup** saves everything to one JSON file, and **Import
backup** merges a file back in. Editing an exported file and importing it is how to make changes outside the
app, such as adding poems or sorting them into folders.

## Workflow

1. In Rhapsode, tap **Export backup**. Keep this file unchanged as the original.
2. Make a copy and edit the copy (or have an AI edit it) following the rules below.
3. Check the edited copy against the original:

   ```sh
   npm run check-backup -- edited.json original.json
   ```

   It reports errors that make the file unsafe to import, lists what importing it will change, and warns
   about edits that import won't carry out.
4. In Rhapsode, tap **Import backup** and pick the edited file. Don't practice between steps 1 and 4: import
   overwrites each poem with the file's copy, so practice records made in between would be lost.

## What import does

- It **adds or overwrites**: a folder or poem whose `id` is already in the app is replaced by the file's copy;
  any other is added.
- It **never deletes**. Removing a poem or folder from the file does nothing; delete it in the app instead.
- It doesn't move practice history when a poem's text changes. History is kept per line number, so editing
  the lines of a poem that has been practiced puts its records on the wrong lines. Edit such poems in the app,
  which moves the history correctly.

## Structure

```json
{
  "version": 1,
  "folders": [{ "id": "mjk2x8a1b2c3", "name": "Lyric" }],
  "poems": [
    {
      "id": "mjk2x9d4e5f6",
      "title": "Kubla Khan",
      "author": "Samuel Taylor Coleridge",
      "lines": ["In Xanadu did Kubla Khan", "A stately pleasure-dome decree:", "…"],
      "breakBefore": [false, false, false],
      "createdAt": "2026-11-19",
      "folderId": "mjk2x8a1b2c3"
    }
  ],
  "lineStats": [],
  "attempts": []
}
```

| Key | Type | Notes |
| --- | --- | --- |
| `version` | number | Always `1`. |
| `folders` | array | Optional; missing in backups made before folders existed. |
| `groups` | array | Optional; missing in backups made before poems in sections existed. |
| `poems` | array | Required. |
| `lineStats` | array | Required. Per-line practice records, made by the app. |
| `attempts` | array | Required. One record per practice session, made by the app. |

### Folders

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique among folders; never change it. |
| `name` | string | Shown in the folder menu. Rename a folder by changing this. |

### Groups

A long poem kept in sections is a group. Each section is a poem in `poems` with the group's `groupId`.

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique among groups; never change it. |
| `title` | string | Required, not empty: the whole poem's title, such as "Inferno II". |
| `author` | string | May be `""`. |
| `folderId` | string | Optional, as for poems. |
| `firstLine` | number | Optional: the number of the first section's first line, for a passage that doesn't start at line 1, such as `390`, or for an epigraph before line 1, such as `-3`. Any whole number but 0: numbering skips 0, so `-3` gives -3, -2, -1, 1, 2. Leave it out for 1. |
| `createdAt` | string | Date added, `YYYY-MM-DD`. |
| `provenance` | object | Optional: where the whole text came from, as for poems but without `section`. Leave it as exported. |
| `lastTested`, `lastFirstPassMisses`, `lastPassed`, `passStreak` | string, number | Optional: the whole poem's own record, from whole-poem run-throughs, kept like a poem's. The app maintains these; leave them as exported and leave them out of new groups. |

A whole-poem run-through also counts as a run-through of each section, so it updates each section's record,
line history and attempts as well.

The app keeps each section's title ("Inferno II, lines 1-42", or "Inferno II, opening" for a section named
"opening"), author and folder in step with its group, and
works out its line numbers from the sections before it, starting at the group's `firstLine`. Import does this too, so change the group, not its
sections.

### Poems

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Unique among poems; never change an existing one. |
| `title` | string | Required, not empty. |
| `author` | string | May be `""`. |
| `lines` | string[] | One entry per line to memorize, in order. No empty entries, no line breaks inside one. |
| `breakBefore` | boolean[] | Same length as `lines`. `true` where a stanza break (a blank line) comes before that line. The first entry is `false`. |
| `continues` | boolean[] | Optional, same length as `lines`. `true` where that entry is a later part of the line before it, such as the second half of a long line that is memorized in halves; it shares that line's number. The first entry is `false`. Leave it out when no line is divided. |
| `firstLine` | number | Optional: the number of the first line, for a passage that doesn't start at line 1, such as `390`, or for an epigraph before line 1, such as `-3` (any whole number but 0; numbering skips 0). Leave it out for 1. A section in a group ignores it; its numbers follow the group's. |
| `createdAt` | string | Date added, `YYYY-MM-DD`. |
| `folderId` | string | Optional. The `id` of a folder in `folders`; leave it out for Unfiled. |
| `lastTested`, `lastPassed` | string | Practice records kept by the app. Leave them as exported; leave them out of new poems. |
| `lastFirstPassMisses`, `passStreak` | number | Practice records kept by the app, as above. |
| `groupId`, `groupOrder` | string, number | Optional, together: the poem is section `groupOrder` (1, 2, 3…) of the group with id `groupId`. No two sections of a group share a `groupOrder`. A poem whose group isn't in `groups` shows as a separate poem. |
| `sectionName` | string | Optional, for a section: its own name, such as `"I-III"` or `"Epigraph"`. Not empty. The app then titles it "Title, name" in place of its line numbers. A poem outside a group ignores it. |
| `provenance` | object | Optional. Where the text came from, for poems added from a versions file ([versions-format.md](versions-format.md)): `added` (date), `file`, `base` (the version the text was built from), `accepted` (`{ version, line }` readings taken from other versions), `corrected` (indexes into `flags` of suggestions used), `edited`, `section` (`{ first, last }`: the lines of the chosen text this poem holds, when it was added as one of several sections), `recommendation`, `versions` (each version's fields except `text`) and `flags`. Leave it as exported; leave it out of new poems. |

Leave `lineStats` and `attempts` exactly as exported.

## Common edits

**Add a folder.** Append `{ "id": "<new id>", "name": "<name>" }` to `folders`, creating the array if it's
missing.

**Move a poem to a folder.** Set its `folderId` to the folder's `id`. To make it Unfiled, remove `folderId`.

**Add a poem.**

1. Get the text from a reliable source rather than from memory: for memorization, one wrong word matters.
2. Split it into lines. Drop blank lines, and trim spaces from both ends of each remaining line; each becomes
   one entry in `lines`.
3. For each line, set `breakBefore` to `true` if one or more blank lines came before it (not counting blank
   lines at the very start), otherwise `false`.
4. Give it a new unique `id`. Any string not already used works, such as a few words of the title plus
   random letters and digits (`"kubla-khan-x7q2"`).
5. Set `title`, `author` and `createdAt` (today's date), and `folderId` if it goes in a folder.
6. Append it to `poems`. Don't add practice-record fields or `lineStats` or `attempts` entries for it.

For example, this text:

```text
Tyger Tyger, burning bright,
In the forests of the night;

What immortal hand or eye,
```

becomes `"lines": ["Tyger Tyger, burning bright,", "In the forests of the night;", "What immortal hand or
eye,"]` and `"breakBefore": [false, false, true]`.

To memorize a long line in parts, give each part its own entry in `lines` and mark every part after the first
with `true` in `continues`. In the app's text box the same line is written with a bar: `first half | second
half`.

**Rename a poem or fix its author.** Change `title` or `author`. This is safe even for practiced poems.

**Change a poem's text.** Safe only for a poem that has never been practiced (no `lineStats` or `attempts`
entries with its `id`). Otherwise edit it in the app.

**Delete a poem, folder or group.** Not possible through import; do it in the app.

## Long poems

Rhapsode works best with poems of about 50 lines or fewer. Enter a longer poem in sections, each a part the
reader can hold in mind as a unit:

1. Add a group to `groups` with a new `id`, the poem's `title` and `author`, `createdAt`, and `folderId` if it
   goes in a folder (create the array if it's missing).
2. Add each section as a poem, as above, with `groupId` set to the group's `id` and `groupOrder` to 1, 2, 3…
   in order. Give it any title; the app retitles it "Title, lines a-b" on import, or "Title, name" if you
   give it a `sectionName`.

The app can also split a poem that's already in it: **Make sections** on its page, which keeps the history.

To group sections that are already poems, add the group and set `groupId` and `groupOrder` on them; their
practice history stays. The easier way is in the app, which offers to group sections titled "Title, lines
a-b".
