# Will an edit change the rest of my Markdown?

## Edit a copy in a desktop browser

Open [Open.html](Open.html) from the extracted folder. You can disconnect first.
Choose a trusted UTF-8 `.md` file up to 1 MiB. It opens as `plan.md`.

1. Tick one task. Press Ctrl+S or Cmd+S and save `plan-copy.md` separately.
2. In the same tab, select the saved copy. **Copy matches** compares it with
   the draft at download. **One byte changed** compares it with the original.
3. Check that the line number matches the task you meant. Count the header and
   blank lines. Review the diff before replacing anything.

Moving notes from another editor? Open [samples/UNDERLINE.md](samples/UNDERLINE.md).
The first date shows its plus signs. The second date appears underlined.
Tick **Review the deadline**, save a copy and reopen it. Only line 9 should change.
Both dates retain their original Markdown. Check the formatting in your publishing tool too.

For a wording edit, try changing the second Friday in two tasks that both
read `- [ ] Ship __Friday__ now`. Check the reported line and the double
underscores. Before switching files, undo the edit and save again. The copy
should match the opening file.

For a timestamp next to a bold word, try `[03:12] Due __Friday__ at noon.`
Select just `Friday` in the editor and replace it with `月曜日`. Reopen the copy
and look for `[03:12] Due __月曜日__ at noon.` in the Markdown. If your copy
lost the formatting, check that you opened the latest `Open.html` in this ZIP.

Reloading discards the draft. The original file stays on disk. This editor
uses the [Vue example](https://github.com/veniameen/gotipe-vue-headless-example/tree/b8d03822b2702d029d59e00da64ddd172e737d18)
and includes its license notices.

When you're back online, you can [answer one question](https://docs.google.com/forms/d/e/1FAIpQLSd_CdryJMyw_1_iylJK2gUJvXXh-iW1sQ2OmncSuA1cu9CBGg/viewform)
without signing in. Keep your file on your computer.

If you want help, sign in to [GitHub](https://github.com/veniameen/gotipe/issues/2)
or [Bluesky](https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i) when online.
Say what you tried and where you got stuck. Replies are public.
Keep documents, file names, paths and private text out of your reply.

Already have an agent's revision? [Check a one-line replacement](https://github.com/veniameen/gotipe-react-markdown-example/blob/main/agent-edit/CHECK.md#review-a-real-edit)
against the whole returned copy with Node.js 24. Download the [separate checker](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-target-check.zip)
and verify its [checksum](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-target-check.zip.sha256).
Choose the intended line yourself. This check covers one plain paragraph.

## Check a save in the terminal

Use Node.js 22, 24 or 26 in this extracted folder. The checker already contains the
GoTipe editor and Markdown parser. You can disconnect before you run it.
No npm install, browser or account is required.
Did an agent change your draft? [Check the draft and the build separately](#catch-an-extra-second-after-a-rebuild).
Starting with a blank note? [Check the first line](#check-the-first-line-of-a-new-note).
Only changing a status? [Check one word in your draft](#check-one-word-in-your-draft).
Already edited a tracked file? [Check the change against Git](#check-a-change-against-git).
If an agent saved a new header, [check your draft against the latest copy](#what-if-an-agent-changed-the-yaml-while-i-was-typing).
[Compare the file your app saved or rebuilt](#did-the-edit-survive-a-rebuild).
If two tasks share a label, [check which one the agent ticked](#did-the-agent-check-the-right-box).
For a file of instructions, [check AGENTS.md or SKILL.md](#check-agentsmd-or-skillmd).

Run `node scripts/check-plan.mjs --help` (or `-h`) for commands you can copy and
two public places to ask a question. Help works offline and reads no document.

**Try a task from the website.** For [Cut the release note](samples/LAUNCH.md)
on the [homepage](https://gotipe.com/#try-markdown), run

```sh
node scripts/check-plan.mjs samples/LAUNCH.md --toggle 10
```

For [Write the migration guide](samples/MEETING.md) in the
[introduction](https://gotipe.com/docs/getting-started/introduction/#check-a-task-in-your-own-markdown-file), run

```sh
node scripts/check-plan.mjs samples/MEETING.md --toggle 6
```

Look for three **PASS** lines. GoTipe ticks the box in memory and checks that
only the space inside the brackets changed. The file on disk stays unchanged.

**Find the right line in your own checklist.** Replace `"../PLAN.md"` with the
quoted path to a local copy. To practice first, use `samples/CHECKLIST.md`.

```sh
node scripts/check-plan.mjs "../PLAN.md" --task-lines
```

The sample lists lines 3 and 4. Open your copy in an editor with line numbers
and check the label on the row you want. Two different tasks can both pass.
Count from 1, including blank lines and YAML. Check the row again if the
file changed.

**Did you mean to tick the box or clear it?** Try both directions on the
[meeting notes](samples/MEETING.md). Line 5 is done. Line 6 is still open.

```sh
node scripts/check-plan.mjs samples/MEETING.md --check 6 --summary
node scripts/check-plan.mjs samples/MEETING.md --uncheck 5 --summary
```

The middle line should read `PASS checkbox checked` for the first command
and `PASS checkbox unchecked` for the second. Both runs leave the file alone.
Try `--check 5` on the same sample. Expect `SKIP edit. The task is already checked.`
and exit code 2. That run only verified the first save.

In your own file, replace `--task-lines` with `--check` or `--uncheck` and
the number you just confirmed. Use `--toggle` if you want to test either
direction. A line number alone cannot tell you whether the task moved.

Listing shows candidate line numbers without printing task text. It does
not edit or save the document. Exit 0 means the checker found candidates.
Exit 2 means it found none or could not read the input. Add `--summary`
to hide the numbers. Only a separate edit can show whether a save and
reopen kept the change. The included [samples/PLAN.md](samples/PLAN.md)
is for wording changes and has no checkboxes.

**To check a paragraph**, replace the path below with a local UTF-8 file up
to 1 MiB. Keep the quotes around paths with spaces.

```sh
node scripts/check-plan.mjs "../PLAN.md"
```

The checker inserts `Reviewed ` at the start of one plain paragraph in memory.
Look for three **PASS** lines. They cover the first save, that insertion and
a save after reopening. Your file stays unchanged. If you see **SKIP** with
a suggested line, inspect that paragraph before choosing it. For example,
to try line 12 and omit positions from the output, run

```sh
node scripts/check-plan.mjs "../PLAN.md" 12 --summary
```

**Got `SKIP edit` on a paragraph?** A paragraph can wrap onto two lines or
start with a link. If the checker suggests `--expect`, change one plain word
in a copy. For example, replace Friday with Monday after the link. Keep
the line break, the link and the rest of the file as they were. Substitute
your original and edited paths below.

```sh
node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md" --summary
```

Look for `PASS paragraph wording` between the two save checks. Running
`--roundtrip` alone skips the wording change.

## Check one word in your draft

The plan says [Ship Friday with Sam.](samples/FRIDAY.md) You asked an agent
to move the deadline to Monday. Did it change anything else?

Try the [new date](samples/MONDAY.md) first.

```sh
node scripts/check-plan.mjs samples/FRIDAY.md --expect samples/MONDAY.md --one-word
```

Look for three passes, including `PASS one word on line 1`. Now try the
[draft that also replaces Sam with Jo](samples/MONDAY-JO.md).

```sh
node scripts/check-plan.mjs samples/FRIDAY.md --expect samples/MONDAY-JO.md --one-word
```

Expect `SKIP edit` and exit 2. A plain `--expect` comparison can accept both
changes. With `--one-word`, changing **only the name** would also pass.
Check the diff to see which word changed.

**Did the agent move the deadline?** Write down the change before you ask.
The [sample instruction](samples/CHANGE.txt) contains one line, `1 Friday Monday`.
The first field is the line in the original file, counting from 1 and including
the YAML header and blank lines. Then come the old word and its replacement.

```sh
node scripts/check-plan.mjs samples/FRIDAY.md --expect samples/MONDAY.md --word-plan samples/CHANGE.txt
```

Look for `PASS planned word on line 1`. A draft that changes only Sam to Jo now
gets `SKIP edit` (exit 2). The old word must occur exactly once on that line,
with the same spelling and case. A second Friday on another line is fine.
GoTipe still has to replay the edit and reopen the result.

For your own file, write the instruction in a local UTF-8 text file. Keep it
separate from the agent's output. Replace `--one-word` with
`--word-plan "../CHANGE.txt"` in the commands below. With `--latest`, use the
line number from the original even if the new header is longer. Add `--saved`
to compare a build too. Review the instruction and diff before accepting the edit.

**Is the deadline bold?** Leave the underscores in place. If the first line
says `[03:12] Due __Friday__ at noon.`, the same `1 Friday Monday` instruction
checks the replacement inside the bold text. Keep a second copy of the file
after reopening and saving it. From the extracted checker folder, run

```sh
node scripts/check-plan.mjs "../ORIGINAL.md" --expect "../note-copy.md" --word-plan samples/CHANGE.txt --saved "../REOPENED.md" --summary
```

Look for `PASS planned word with emphasis`, `PASS reopen and save again`
and `PASS saved file`. The middle check reopens the replay in memory.
The last check compares the actual second copy against the expected bytes.
Replace the paths with yours. For a different line or word, use your own
instruction file.

This check accepts one whole word in bold or italic in a paragraph, heading or
a single-line top-level list item. The replay keeps the original markers when
the source edit and the editor's saved Markdown parse to the same document.
A changed link, new brackets or different markers need a separate review.
Keep using plain text for `--one-word` without an instruction.

**Try your own file.** Keep the original and the agent's draft as separate
UTF-8 files up to 1 MiB each. Replace both quoted paths with your own.

```sh
node scripts/check-plan.mjs "../CURRENT.md" --expect "../EXPECTED.md" --one-word
```

This replays the edit in memory and leaves both files untouched.

**Why did the diff change after a rebuild?** Suppose the draft moves Friday
to Monday. The build also advances the YAML timestamp by one second.
The two-file check can pass because it never saw the build output.
Keep the approved draft. Add `--saved "../REBUILT.md"` after `--one-word`
to [compare the rebuilt file](#did-the-edit-survive-a-rebuild). That extra
second gives `REVIEW saved file` (exit 1). If the timestamp already changed
in the draft alongside the deadline, expect `SKIP edit` (exit 2).

One word here means one existing run of letters and numbers, including
combining marks, in plain text. A hyphen separates runs. A script without
spaces can have several words in one run. Spaces, punctuation and all other
bytes must stay the same. You can put `--one-word` after `--latest "../LATEST.md"`
for a separate YAML change, or use it with `--stdin --expect "../EXPECTED.md"`.
Put `--summary` last to hide positions.

Did you catch an extra edit? If you want to reply, sign in to
[GitHub](https://github.com/veniameen/gotipe/issues/2) or [the original Bluesky thread](https://bsky.app/profile/veniameen.bsky.social/post/3n5p3hp744s2t).
Say whether you used a sample or your own file and what happened after saving.
Replies are public. Keep names, paths, document text and terminal output private.

## Check the first line of a new note

Keep the file as it was before typing. It can be empty or contain just a YAML
header and blank lines. In a separate copy, append one plain line such as
`First` and end it with a newline. Keep the header and every blank line.
Use LF for a new empty file. If the header uses CRLF, keep CRLF.

From the extracted checker folder, replace both paths below.

```sh
node scripts/check-plan.mjs "../BEFORE.md" --expect "../AFTER.md" --summary
```

Look for `PASS first paragraph` between the two passing save checks.
A missing final newline can give `REVIEW`. Run again without `--summary`
to find the first differing byte. A heading or another body line gives
`SKIP`. Use a file path for an empty original. An empty pipe could mean Git
failed to read the file.

The checker replays the edit in memory. In your app, also check whether
`onSave` ran and whether the same text came back after reopening the note.

## Check a task in your own plan

Try the [four lines from the React guide](samples/CHECKLIST.md) as they are.
Line 4 says “Check **0042**”. Line 3 links to the [local guide](samples/guide.md).

```sh
node scripts/check-plan.mjs samples/CHECKLIST.md --toggle 4
```

Now pick a single-line task or subtask in your own checklist. Replace
the path and `4` below. Count from 1, including blank lines and any YAML header.

```sh
node scripts/check-plan.mjs "../PLAN.md" --toggle 4
```

GoTipe checks or unchecks that task in memory. It leaves the file on disk
alone. The checker expects only the character between the brackets to change.
It compares the whole file before the edit, after the edit and after reopening.

```text
PASS open and save
PASS checkbox toggle on line 4
PASS reopen and save again
```

**Has the file changed since you picked the line?** A different task can
now occupy line 4 and still pass. Open the current file, make a fresh copy
and tick just the box you meant in the copy. Keep the line endings. Compare
the current file with that copy, in this order.

```sh
node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md"
```

Look for `PASS your edit` with the new line number between the two save
checks. If another edit moves the task again, review the latest file first.

**Did the intended task get checked?** A wording change on the same line
can also pass the comparison above. To require a check, look up the task in
the original file first. If it is on line 5, run

```sh
node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md" --check 5
```

Look for `PASS checkbox checked on line 5` between the two passing save checks.
Use `--uncheck 5` to require the reverse. A different row, a wording change
or the opposite action gives **SKIP** and exit code 2. A line number cannot
identify a task across revisions. If the original changed, read it again.

**REVIEW** means another difference needs attention. **SKIP** leaves the edit
unverified. If you miss a row, check the suggested line numbers in your editor.
The checker shows up to five nearby tasks in file order. If the number is past
the end of the file, it starts at the top. It never picks a different task for
you. Add `--summary` to hide positions.

**Will the other task keep its indentation?** In [the two indented tasks](samples/INDENTED.md),
both bullets start with two spaces. Only the first task is checked.

```sh
node scripts/check-plan.mjs samples/INDENTED.md --roundtrip
node scripts/check-plan.mjs samples/INDENTED.md --toggle 2
```

With `@gotipe/markdown` 0.1.4 both commands pass. The second reports
`PASS checkbox toggle on line 2` and reopens the result in memory. The spaces
before both bullets survive. Neither command writes to disk.

In 0.1.3 the second command [lost the indentation](https://github.com/veniameen/gotipe/commit/75ff799d418e857e16eb3e3391494abf1925b273)
on line 1. A list with a reference link such as `[Ship][ref]` and a separate
`[ref]: guide.md` definition can still trigger **REVIEW**. Keep the original
and inspect the diff before saving.

**Can I check a subtask without checking its parent?** In [the release plan](samples/SUBTASKS.md),
line 5 says “Follow the download link”. Its parent on line 3 is still open.

```sh
node scripts/check-plan.mjs samples/SUBTASKS.md --toggle 5
```

Look for three **PASS** lines. Only the space inside the brackets on line 5
should change. For your own plan, count every line from the top of the file.
Keep one task per line and use checkboxes at every level. A change to the
indentation anywhere in the file gives **REVIEW**.

**No eligible checkbox?** Multiline items and lists that mix tasks with plain
bullets can look like checklists. Use `--roundtrip` to check two saves
without editing. For an ordinary list, change one plain word in a single-line
item in a copy and compare the files with `--expect`.

## Check AGENTS.md or SKILL.md

What happens to the instructions if you just open the file and save it?
Replace the path with your local file and run this in the extracted folder.

```sh
node scripts/check-plan.mjs "../AGENTS.md" --roundtrip --summary
```

Two **PASS** lines mean both saves matched every byte, including any YAML header.
To test an edit, make a copy. Pick a single-line item in a top-level list.
For example, in ``1. Run `npm test` before merging.`` change only `Run` to
`Rerun`. Keep the numbering and line endings. Supply both paths below.

```sh
node scripts/check-plan.mjs "../AGENTS.md" --expect "../EDITED.md" --summary
```

Look for `PASS list item wording` between the two save checks. GoTipe replays
the edit in memory and compares the result with your copy. Neither command
modifies the files or runs their instructions.

You can also change the date after a link. In a copy of the list below,
change `on Friday` to `on Monday` in either item and run the same command.

```md
- Check [Friday](./plan.md) on Friday.
- Run `npm test` on Friday.
```

Keep the other line, the link and the command intact.
Changing the link label or the code itself gives **SKIP**.

**Can I edit a date after a link?** Try this paragraph on one line. Keep the
link as it is and replace only `Friday` with `Monday` in your copy.

```md
Review [the plan](./plan.md) before the meeting on Friday and bring the checklist.
```

**What if the paragraph wraps?** Make the same change on the second line.
Keep the line break in both files.

```md
Review [the plan](./plan.md) before the meeting
on Friday and bring the checklist.
```

Run the same `--expect` command on each pair. Look for `PASS paragraph wording`
and `PASS reopen and save again`. The checker compares the entire file,
including the link, against your edited copy.
**REVIEW** can flag an unexpected change on another line. Edits to link
destinations, formatted words or multiline list items give **SKIP** with
this command. To check a word in bold or italic, use `--word-plan`.

**What happens to bold links?** When you change a nearby date, Markdown
0.1.4 [keeps the original markers](https://github.com/veniameen/gotipe/commit/99f29c1f6319c972b762b2376097a2cef79fe8bb)
in the simple case `**[the plan](./plan.md)**`. Version 0.1.3 could save it as
`[**the plan**](./plan.md)`. Both look alike. If the file also uses reference
links, inspect the diff. Run without `--summary` to see the first difference.

## Try the two included files

Open [PLAN.md](samples/PLAN.md) and [EDITED.md](samples/EDITED.md) side by side.
On line 8, “Update the schedule.” becomes “Confirm the schedule.” The time
`16:30`, ID `0042`, table link and CRLF line endings should all survive.

```sh
node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md
```

```text
PASS open and save
PASS your edit on line 8
PASS reopen and save again
```

For an insertion on the same line, run `node scripts/check-plan.mjs samples/PLAN.md`.
With no arguments, `node scripts/check-plan.mjs` uses a longer built-in plan
with nested YAML. Its insertion is on line 10.

## Check a change against Git

Both Desktop and Mobile have a task called `Test login`. You asked your agent
to tick Mobile. Checking that a box changed would also pass for Desktop.

Open the diff in your editor. On the **committed** side, find the task by
its heading and note the line number. Suppose Desktop is on line 3 and
Mobile is on line 5. Replace `5` below with the line you wanted.

Run this in Bash or zsh from the repository root with the extracted
`gotipe-markdown-check` folder beside the repository. Replace both instances
of `PLAN.md` with the path from the root if your file lives elsewhere.

```sh
(
  set -o pipefail
  git --no-lazy-fetch cat-file blob "HEAD:PLAN.md" |
    node "../gotipe-markdown-check/scripts/check-plan.mjs" --stdin --expect "PLAN.md" --check 5 --summary
)
```

- **Mobile only** gives three passes, including `PASS checkbox checked`, and
  exit status 0. GoTipe replays the edit in memory, compares every byte with
  the working file and checks again after reopening. Nothing is written or staged.
- **Desktop only** gives `SKIP edit. The copy changes a different line.` and
  exit status 2. Check the heading before changing the line number.

Use `--uncheck 5` to require clearing the box. For a word in a plain paragraph
or single-line top-level list item, replace `--check 5` with `--one-word`.
Review which word changed in the diff. A heading edit gives **SKIP**.

The comparison includes staged changes. If the staged copy is exactly what
the agent started from, use `:PLAN.md` instead of `HEAD:PLAN.md` and look up
the line in that copy. Two edits or different line endings can give **SKIP**.
If Git fails or lacks
[`--no-lazy-fetch`](https://git-scm.com/docs/git#Documentation/git.txt---no-lazy-fetch),
use two saved copies. Keep the diff, Git errors and shell history private.
`--summary` only controls the checker’s output.

Did the check catch the wrong task in your plan?
To reply, sign in to [GitHub](https://github.com/veniameen/gotipe/issues/2)
or [Bluesky](https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i).
Say what you checked and whether it worked. Replies are public.
Leave out names, paths, document text and terminal output.

## Try your own edit

For a blank file or a YAML header, [check the first line](#check-the-first-line-of-a-new-note).
For existing text, keep your original file. In a separate copy, try one of these changes.

- Check or uncheck one single-line task or subtask. For example, change
  `- [ ] Cut the release note` to `- [x] Cut the release note`. Keep the label intact.
- In a paragraph, change one plain word on one source line, even after a link.
- Change one plain word in a single-line top-level list item.
  For example, change `- [ ] Ask **Sam**` to `- [ ] Tell **Sam**`. Keep the box intact.

Keep the encoding and line endings. Replace both paths below and quote paths with spaces.

```sh
node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md"
```

The checker reads UTF-8 files up to 1 MiB. It edits in memory and compares the
entire result with your copy. It never writes either file or prints their text.

- **PASS** on all three steps means this particular edit matched your copy exactly.
- **REVIEW** shows where an unexpected difference starts. Check the first save.
  An edit beside `__bold__` can change underscores to stars.
- **SKIP** means the checker could not replay that edit. If you changed just
  one word and got a warning about line endings, check whether your editor
  converted CRLF to LF on save. Start from a fresh copy. Keep the original
  line endings, final newline and UTF-8 byte order mark (BOM) if present.
  In a checklist, toggle a single task or subtask. For a wording change,
  pick a single-line top-level item. Keep bullets, numbers, links and formatting.
  A list mixing tasks and ordinary bullets stays read-only. You can check
  that file unchanged with `--roundtrip`. A separate checklist with tasks
  only lets you test a toggle on that checklist.

For a paragraph in the original file, run `node scripts/check-plan.mjs "../PLAN.md"`
to try one insertion in a paragraph. If the plan has only a task list, the
checker suggests a checkbox check. Use `node scripts/check-plan.mjs "../PLAN.md" --roundtrip`
for two saves without typing. Neither check replays the change in your copy.

## Catch an extra second after a rebuild

The draft passed. Why did the next diff include a timestamp?
[Watch the 26-second comparison](https://veniameen.github.io/gotipe-react-markdown-example/rebuild.mp4) · [Captions](https://veniameen.github.io/gotipe-react-markdown-example/rebuild.vtt)
The video shows excerpts from the four sample checks below. Both links open online.

Use Node.js 22, 24 or 26.
The checker runs offline. It reads the files and leaves them untouched.

The agent changed Friday to Monday. The build picked up that edit and
advanced the YAML timestamp from `18:00:00Z` to `18:00:01Z`.
Compare [the original](samples/BEFORE.md) and [the draft](samples/DRAFT.md).

```sh
node scripts/check-plan.mjs samples/BEFORE.md --expect samples/DRAFT.md --one-word --summary
```

All three checks pass. Now include [the file the build wrote](samples/BUILD.md).

```sh
node scripts/check-plan.mjs samples/BEFORE.md --expect samples/DRAFT.md --one-word --saved samples/BUILD.md --summary
```

Expect `REVIEW saved file` and exit 1. The body matches. The header differs.

Did the draft already contain the extra second? Treat `BUILD.md` as the
agent’s reply and compare it directly with the original.

```sh
node scripts/check-plan.mjs samples/BEFORE.md --expect samples/BUILD.md --one-word --summary
```

Look for `SKIP edit` and `The YAML header already differs in the draft.`
The checker exits with code 2 before replaying the edit. In this example
both the header and the body changed. If you see this on your own file,
review the header in the draft first. Keep the original, draft and build
output separate. The checker never decides which timestamp to keep.

For your own Markdown, replace the three paths with separate UTF-8 files
up to 1 MiB each. Quote paths that contain spaces. Use the first command
if you only have two files. Check the diff to confirm *which* word changed.
A single change to the wrong word can pass.

**What if the build restores the original timestamp?** Swap the last two
sample files. Now the agent changed both the day and the timestamp, and the
build kept Monday but put the timestamp back.

```sh
node scripts/check-plan.mjs samples/BEFORE.md --expect samples/BUILD.md --one-word --saved samples/DRAFT.md --summary
```

Look for “The saved YAML header matches the original. The saved body matches the draft.”
The command still exits with code 2. A matching body cannot verify an edit that
also changed the header in the draft.

**Where did the first unexpected change appear?** If you want to share the
result, sign in to [GitHub](https://github.com/veniameen/gotipe/issues/2) or
[the one-word post on Bluesky](https://bsky.app/profile/veniameen.bsky.social/post/3n5p3hp744s2t).
One sentence is enough. Say whether you tried a sample or your own file and
what changed in the draft or the build. Reports are public.
Leave out file names, paths, document text and terminal output.

## Did the edit survive a rebuild?

You changed “Ship Friday” to “Ship Monday” in a generated plan. The preview
shows Monday. Run the generator again and Friday can come back if the change
never reached the source it reads.

Keep the original Markdown as `PLAN.md` and the approved edit as `EDITED.md`.
Save your app's output or regenerate the plan as a third file, `REBUILT.md`.
Run this in the extracted folder with your own paths.

```sh
node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md" --one-word --saved "../REBUILT.md" --summary
```

- `PASS reopen and save again` covers the editor replay in memory.
- `PASS saved file` means the output you supplied matches the approved edit
  byte for byte, including the final newline. The checker reads the files
  locally. It cannot tell when or how the output was generated.
- `REVIEW saved file` (exit 1) means the output differs. If Friday came back,
  check the source the generator reads, correct it there and rebuild.
  A missing file or a link to an input file stops the check (exit 2).

If your build converts LF to CRLF or back, the report can still tell you
which wording survived. “Only line endings differ from the approved body”
means the edit survived. “Only line endings differ from the original body”
means it was lost. Check the YAML header separately. Both cases keep exit 1.

**Try a rebuild with the included files.** The meeting moved from 16:30 to
17:00. Your edit changes “Update the schedule” to “Confirm the schedule”.
Which change made it into the [rebuilt plan](samples/REBUILT.md)?

```sh
node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md --one-word --saved samples/REBUILT.md
```

Expect `REVIEW saved file` and exit 1. The body matches your edit. The YAML
header differs. To see what losing the edit looks like, replace only the
path after `--saved` with `samples/LATEST.md`. This time the body matches
the original. The first difference is in the header in both runs.

If you have reviewed the new time and status in the
[separate revision](samples/LATEST.md), require **both** changes in the output.

```sh
node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md --latest samples/LATEST.md --one-word --saved samples/REBUILT.md
```

All four checks should pass. For your own files, verify the newer header
independently before using `--latest`. A changed timestamp alone still
counts as a difference. Omit `--summary` to see the first differing byte
and line locally. Review the rest of the diff too.

**Why can the saved bytes match after a REVIEW?** Change Friday to Monday
after `**[guide](./guide.md)**`. The offline HTML editor can keep the bold
markers around the link. The terminal replay uses the published Markdown
writer, which can move them inside the label. With `--saved`, a REVIEW or
SKIP during replay now includes a separate comparison when the inputs are
valid. A match means the supplied output has the expected bytes. The replay
still needs review and keeps its nonzero exit code.

For a checkbox, replace `--one-word` with `--check 9` or `--uncheck 9` using
the original line number. With `--latest`, the result must keep the newer
YAML **and** the approved body. Put `--saved` after the edit options and
before `--summary`. You can also pipe the original via `--stdin` when you
omit `--latest`. Check the final PDF separately if your app produces one.

## What if an agent changed the YAML while I was typing?

[PLAN.md](samples/PLAN.md) says the meeting starts at `16:30`.
In [your draft](samples/EDITED.md) you changed “Update the schedule” to
“Confirm the schedule”. Meanwhile an agent moved the start to `17:00` and
added a status in [the latest copy](samples/LATEST.md).

```sh
node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md --latest samples/LATEST.md
```

Look for `PASS your edit on line 9`. The new status pushed the sentence down
one line. GoTipe opens the latest copy, replays the wording change and
reopens the result in memory. All three checks must pass. The expected bytes
include the new time, its quotes and comment, and your edited sentence.

To try your own files, supply the version you opened first, your draft after
`--expect` and a fresh copy from disk after `--latest`. Append `--summary`
to hide positions. All three files stay untouched.

The latest copy must change only the fenced YAML header. Even a change to
the final newline in the body gives **SKIP**. Your draft must keep the original
header and change only one supported part of the body. Keep the same UTF-8
byte order mark, if present, throughout.

Before saving, ask which time you meant to confirm. The checker compares
bytes and leaves that decision to you. It does not validate YAML or lock
the file. Your app should write only if the revision it checked is still current.

## Did the agent check the right box?

Both sections of [the release plan](samples/RELEASE.md) say “Check the links”.
[The draft](samples/CHECKED.md) ticks the Mobile task on line 9.
[The copy on disk](samples/UPDATED.md) adds a YAML field, moving that task
to line 10. Run this from the extracted folder or the project root.

```sh
node scripts/check-plan.mjs samples/RELEASE.md --expect samples/CHECKED.md --latest samples/UPDATED.md --check 9
```

Look for three `PASS` lines including
`PASS checkbox checked on line 10 (original line 9)`.
Try `--check 6` instead. That picks the Website task. You should see
`SKIP edit` even though both labels match.

For your own files, choose the task in the **original** and count from line 1,
including YAML and blank lines. Put the draft after `--expect` and the copy with
only the YAML change after `--latest`. Use `--uncheck` to verify a cleared box.

```sh
node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md" --latest "../LATEST.md" --check 9 --summary
```

Replace 9 with the original line number. The checker replays one edit in memory.
It never writes the three files. If the body on disk changed too, compare both
drafts with the original before you save.

## Describe the result without sharing the document

```sh
node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md" --summary
```

Add `--summary` at the end of any file check, including a paragraph insertion
or `--roundtrip` for two saves without edits. The summary omits paths, document
text and positions. Nothing is sent. For a mismatch in the editor replay, run again without
`--summary` to see the byte and line numbers locally.

**The timestamp looks the same. Why did the edit skip?** A visual editor
can display `[03:12]` while saving `\[03:12\]`. If you also changed a word,
`--expect` sees both changes. Compare the raw Markdown on the line it names.
To isolate the word, edit a fresh copy in source mode and keep the original
brackets. Check the result again. **REVIEW** on the second try means GoTipe
itself saved different bytes. Keep the original until you inspect the diff.

A full **PASS** means the checker reopened the result in memory. Your files on disk
stay unchanged. For a checklist, confirm the label on the original line.
To include the copy saved by your app, use [`--saved`](#did-the-edit-survive-a-rebuild).

After **PASS** or **REVIEW** on your own file, an interactive terminal offers
two public reply links. If the checker misses a checkbox or cannot replay an
edit, you may see the GitHub link after the **SKIP** hint. Try the hint first.
Nothing opens or sends automatically. Use `--summary` to hide links and positions.

If the diff surprises you, one sentence is enough. For example,

> I changed a weekday and the bold markers moved inside a link on another line.

We can try to reproduce that with invented text. You keep the file.

To [reply in the existing GitHub thread](https://github.com/veniameen/gotipe/issues/2), sign in and
keep either “sample” or “own file” in the first line. What did you need
to preserve, and did the saved file meet that need? If you got SKIP,
which hint did you see and could you finish the check? You can also
[reply on Bluesky](https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i).
Both channels are public. Leave out paths, filenames, private text and credentials.

[Source and React example](https://github.com/veniameen/gotipe-react-markdown-example#check-your-own-markdown-plan).
See `NOTICES.txt` for the versions and licenses in this ZIP. The
[build script on GitHub](https://github.com/veniameen/gotipe-react-markdown-example/blob/main/scripts/prepare-offline.mjs)
shows how the editor and parser get bundled. To run the included tests offline, use
`node --test`. The tests create temporary sample files.
