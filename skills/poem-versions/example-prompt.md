# Examples: asking an AI to gather versions

Prompts to paste into an AI assistant (with web access) that has this repository open. They're examples
rather than fill-in templates: change what's specific to the poem, following the notes at the end.

Poems differ a lot in how many real versions they have. Some have one text that every good edition prints;
some have one good text and copies with typos; some have rival texts with fair claims. If you don't know which
kind you have, start with the first prompt: it asks the AI to find out and report what it found. The others
are for when you already know, or want to steer.

## Not sure which kind of poem it is

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Find the text of "The Darkling Thrush" by Thomas Hardy, title "The Darkling Thrush", author "Thomas Hardy".
I don't know how many versions there are. Check three or four reliable, independent sources first and
tell me which case this is: one text that they all agree on; one good text with copies that have
typos or scanning errors; or real versions (the author's revisions, or editions that disagree).
Include only versions that differ from each other in some way, plus one more if needed to show which
reading is right. If they all agree, write a file with one version and say so.
Write work/darkling-thrush.versions.json, then run: npm run check-versions -- work/darkling-thrush.versions.json
and fix everything it reports.
```

## Only one text

For a poem you expect every good edition to print the same way.

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Find the text of A. E. Housman's "Loveliest of trees, the cherry now" (A Shropshire Lad II).
Title "Loveliest of trees", author "A. E. Housman", folder "Housman".
I expect there's only one text. Check it against two or three reliable editions; if they agree,
write a file with one version, from the best of them, and say in the recommendation which sources
you checked. Don't search further for differences that aren't there, and don't count copies of one
web page as separate versions.
Write work/loveliest-of-trees.versions.json, then run: npm run check-versions -- work/loveliest-of-trees.versions.json
and fix everything it reports.
```

## One good text, and copies with typos

For a poem with one standard text, where you want to know about bad copies (often a single one with a typo
or a scanning error) so you can be sure you're not learning one.

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Find the text of Keats's sonnet "On First Looking into Chapman's Homer", title "On First Looking into
Chapman's Homer", author "John Keats". Use a reliable edition as the base. If other copies differ only by
typos, scanning errors or dropped punctuation, include one of them as a second version and flag each
difference as a likely error, so I can see what to avoid. Don't include several copies that share the
same mistake. Only treat a difference as a real version if an edition you can name prints it.
Write work/chapmans-homer.versions.json, then run: npm run check-versions -- work/chapmans-homer.versions.json
and fix everything it reports.
```

## Checking your own copy

For a text you typed from a book, to catch typing mistakes.

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Check my copy of Christina Rossetti's "Remember" in work/remember.txt against one or two reliable
editions. Title "Remember", author "Christina Rossetti". Use the best edition as the base and my copy as a
second version, and flag every place mine differs. Most will be my typing mistakes; say so where that's
clear, and say where my book may simply have a different reading.
Write work/remember.versions.json, then run: npm run check-versions -- work/remember.versions.json
and fix everything it reports.
```

## Rival texts with fair claims

For a poem where editions genuinely disagree and more than one reading has a case. This one worked for a long
poem in Italian.

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Find 2-4 independent versions of Dante's Inferno, Canto II, in the original Italian
(different editions, not copies of one website). Title "Inferno II", author "Dante Alighieri",
folder "Dante". Lay the text out in tercets with a blank line between them.
Propose sections of about 45-50 lines.
Write work/inferno-ii.versions.json, then run: npm run check-versions -- work/inferno-ii.versions.json
and fix everything it reports.
```

## The author revised it

For a poem the author changed between printings. Say which form you want to learn; the others come along
for comparison.

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Find Wordsworth's "I wandered lonely as a cloud". Title "I wandered lonely as a cloud", author
"William Wordsworth". I want the revised text of 1815 and later, as the base. Also include the first
printed text of 1807 as a second version, and flag the differences as the author's revisions, not errors.
If you find editions that differ from the 1815 text in other ways, include the one with the most
differences and flag them.
Write work/i-wandered-lonely.versions.json, then run: npm run check-versions -- work/i-wandered-lonely.versions.json
and fix everything it reports.
```

## Old spelling or modern spelling

For older poems, where modern editions change the spelling and punctuation of the first printing.

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Find Shakespeare's Sonnet 73, title "Sonnet 73", author "William Shakespeare", folder "Shakespeare".
I want a modern-spelling text as the base. Include the 1609 Quarto text as a second version, and flag
spelling and punctuation changes as editorial. Flag separately, and explain, any place where modern
editions change a word, not just its spelling. Keep the sonnet as one stanza.
Write work/sonnet-73.versions.json, then run: npm run check-versions -- work/sonnet-73.versions.json
and fix everything it reports.
```

## No text the poet approved

For poems the author never published, where editors work from manuscripts and disagree.

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Find Emily Dickinson's "Because I could not stop for Death", title "Because I could not stop for Death",
author "Emily Dickinson", folder "Dickinson". She didn't publish it, so editions differ. Include the
text from a modern edition based on her manuscripts (Johnson or Franklin) as the base, and the first
printed text of 1890 if you can find a reliable copy, and flag each difference, including dashes,
capitals and any missing stanza. Say in the recommendation which edition you used and why.
Write work/because-i-could-not-stop.versions.json, then run: npm run check-versions -- work/because-i-could-not-stop.versions.json
and fix everything it reports.
```

## A traditional ballad or song

For poems with no single author's text, where collected versions can differ in whole stanzas.

```text
Read skills/poem-versions/SKILL.md and docs/versions-format.md in this repo and follow them.
Find the ballad "Sir Patrick Spens", title "Sir Patrick Spens", author "Anonymous", folder "Ballads".
I want the version in Child's collection known as 58A. Use it as the base. Include other printings of
58A, if any differ, but don't mix in other Child versions or later retellings, since those are different
poems rather than versions of this one. Mention in the recommendation if another version is better known.
Write work/sir-patrick-spens.versions.json, then run: npm run check-versions -- work/sir-patrick-spens.versions.json
and fix everything it reports.
```

## Adapting them

- **The poem.** Name it precisely: the author, the title, and the part (a canto, book or numbered poem in a
  collection) if it's part of a longer work.
- **What you expect**, if you know: one text, one text with bad copies, or rival texts. If you don't know,
  use the first example and let the AI tell you.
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
