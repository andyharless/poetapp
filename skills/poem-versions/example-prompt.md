# Example: asking an AI to gather versions

A prompt that worked for a long poem in Italian, to paste into an AI assistant (with web access) that has
this repository open. It's an example rather than a fill-in template: change what's specific to the poem,
following the notes below it.

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Find 2-4 independent versions of Dante's Inferno, Canto II, in the original Italian
(different editions, not copies of one website). Title "Inferno II", author "Dante Alighieri",
folder "Dante". Lay the text out in tercets with a blank line between them.
Propose sections of about 45-50 lines.
Write work/inferno-ii.versions.json, then run: npm run check-versions -- work/inferno-ii.versions.json
and fix everything it reports.
```

## Adapting it

- **The poem.** Name it precisely: the author, the title, and the part (a canto, book or numbered poem in a
  collection) if it's part of a longer work.
- **Language and translation.** For a poem not in English, say whether you want the original or a
  translation. A translation's versions should all be by one translator (different printings or editions of
  it), since different translations differ in nearly every line. For example: "in Longfellow's translation".
- **Which form of the poem**, if the author revised it: "the 1850 Prelude", "the final 1855 text", or "gather
  both the 1798 and 1817 texts".
- **Title, author and folder** as you want them in Rhapsode. Leave out the folder for Unfiled.
- **Layout**, if the poem has a regular stanza form the AI should keep (tercets, quatrains, sonnets as one
  stanza). Leave it out for most poems: the AI keeps each source's stanza breaks.
- **Sections**: only for long poems, and only the length you want. The AI chooses how many from that. Leave it
  out for poems under about 60 lines; the skill adds sections to longer ones anyway, at about 50 lines.
- **Your own files**: "Also use the text in work/my-copy.txt as a version" if you have one, such as a copy you
  typed from a printed book.
- **The file name**: `work/<short-title>.versions.json`. The `work/` folder is ignored by git.
