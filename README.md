# React Markdown editor with GoTipe and Vite

[**Open a local file in React**](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown)
in your browser. Select **Open .md** and choose a trusted UTF-8 file up to 1 MiB.
Change one word or tick a task. In a long file, scroll back to the top for
**Save a copy** and the optional **Answer one question** link (**One question**
on small screens). Open the downloaded `note-copy.md` and compare it with the
original. No account or installation required.
The editor reads the file locally and skips external images. A link you follow can open another site.

**Did a pasted table turn into lines of pipes?** [Open the Markdown source as a file](#why-did-the-table-paste-as-text).
If the table renders but a value moved, [check the backslash between two cells](#check-a-table-after-a-task-edit).

**Renaming a heading?** [Check the links that point to it](#check-a-heading-change-before-committing).
A one-word diff can still break the table of contents.

Already have the file open in an IDE? [Start from a saved path](#open-a-saved-file-from-a-terminal) with Node.js.

[**Host the same editor**](#host-the-file-editor-on-a-static-server) on your own domain.
The [static ZIP](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-file-editor.zip)
includes both file buttons. The editor and the separate Vite starter also support
**Ctrl+O** and **Ctrl+S** (**⌘O** and **⌘S** on Mac).

The [short link](https://veniameen.github.io/gotipe-react-markdown-example/editor/)
opens the same file editor. In the downloaded Vite starter, use `npm run markdown`
or visit `/?markdown`. Its home page opens the general block editor.

**Try it without a keyboard.** [Watch the 19-second walkthrough](https://veniameen.github.io/gotipe-react-markdown-example/touch/two-tasks.mp4)
or [read the captions](https://veniameen.github.io/gotipe-react-markdown-example/touch/two-tasks.vtt).
Save [the 91-byte checklist](https://veniameen.github.io/gotipe-react-markdown-example/touch/release.md).
Both sections say “Check the build”. Tick only the task under **Web**.
After reopening the copy, **Desktop** should still be unchecked.
The video uses Chrome with touch emulation. The system file chooser is off screen.

**Want to see the React callback?** [Edit the React code in LiveCodes](https://livecodes.io/?config=https%3A%2F%2Fveniameen.github.io%2Fgotipe-react-markdown-example%2Flivecodes.json).
Tick **Review the release notes** in the preview. Console shows the Markdown
that `PageEditor` passes to `onChange`, including `- [x] Review the release notes`.
Change **Ship Friday.** to **Ship Monday.** in the JSX to run a fresh example.

[Check the link after a task edit in Codi.link][codi-task].
Tick **Ship Friday**. The Markdown below the editor should show `- [x] Ship Friday`
and keep `[Spec](https://gotipe.com/)`. Clear the box, then change the heading
in the preview. The callback now reports **Check the other edits.**

Both playgrounds load packages from esm.sh. Use sample text only.
Codi.link includes the code in its URL. Keep your own files in the local editor above.

[Watch the React callback](https://veniameen.github.io/gotipe-react-markdown-example/callback.mp4) · [Callback transcript](https://veniameen.github.io/gotipe-react-markdown-example/callback.vtt)

[Watch the 32-second demo](https://veniameen.github.io/gotipe-react-markdown-example/one-byte.mp4) · [Transcript](https://veniameen.github.io/gotipe-react-markdown-example/one-byte.vtt) · [Save the sample file](https://veniameen.github.io/gotipe-react-markdown-example/release.md)

**Which “Check the links” did you mean?** Open `release.md` and tick only the
task under **Mobile**. Save a copy and reopen it. **Website** should still be
unchecked. On line 14, a single `x` replaces a space. Both link targets, the
YAML header and the line endings stay intact in this example. The links are
sample text. The video shows the editor with added shortcut labels and a diff.

To run this editor on your machine, [get the file editor starter](#run-the-file-editor-locally).
Cloned this repository or clicked **Use this template**? [Run the two-note demo](#run-it-locally).

**Try a one-word edit.** Save `[03:12] Due __Friday__ at noon.` in a Markdown
file. Open it in React and replace **Friday** with **Monday**. In the copy,
look for `[03:12] Due __Monday__ at noon.` with both brackets and the double
underscores intact. Undo the edit in the same tab, save another copy and
compare it with the original. Look for `__Friday__` and the unescaped timestamp.
The starter checks a single text change against the full
draft. More complex edits can reformat a paragraph. Review the diff before
replacing the original. You can [check the saved word offline](#check-one-word-in-your-draft)
with a separate instruction and a second copy.

[**Edit two notes in your browser**](https://veniameen.github.io/gotipe-react-markdown-example/).
Type `1` after **Draft A**. Switch to **b.md**, type `2` after **Draft B**, then
return to **a.md**. Look for **Draft A1** and **Draft B2** in the saved strings.
Both YAML titles, the double underscores and the different line endings should
survive. Use sample text only. Reload to reset.

- **Already have an agent’s draft?** [Find the extra second in a rebuilt file](#catch-an-extra-second-after-a-rebuild). Then compare your own copies offline.
- **Have a file picker in your app?** [Save a separate copy with one checkbox changed](#check-a-task-in-a-browser-app) and verify it after reopening.
- **Moving notes from another editor?** [Compare two ways to underline a date](#check-underline-before-migrating-markdown).
- **Two tasks have the same label?** [Check which box the agent ticked after the YAML changed](#did-the-agent-check-the-right-box).
- **Still typing when Save returns?** [Keep the newer draft](#keep-typing-during-a-save) or [check a conflict with an agent](#save-after-an-agent-edits-the-same-plan).
- **Already using React?** [Copy the file component](#use-markdownfile-in-your-react-app) and [check a change beside bold text](#check-one-edit-inside-a-formatted-paragraph).
- **Starting a project?** [Run the two-note example](#run-it-locally) or [try tab autosave](#try-a-markdown-editor-with-autosave).
- **Have your own file?** [Edit a copy offline](#check-your-own-markdown-plan) in a desktop browser or [check AGENTS.md or SKILL.md](#check-agentsmd-or-skillmd) with Node.js.

How did the edit go? [Choose one answer in Google Forms](https://docs.google.com/forms/d/e/1FAIpQLSd_CdryJMyw_1_iylJK2gUJvXXh-iW1sQ2OmncSuA1cu9CBGg/viewform).
The answer goes to the GoTipe team. No sign-in, email address or file required.

To share details publicly, sign in to [reply on GitHub](https://github.com/veniameen/gotipe/issues/2)
or [Bluesky](https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i).
One sentence about what changed after reopening or where you got stuck is enough.
For a question about saving in React, [get help with your own app](https://github.com/veniameen/gotipe/issues/new?template=integration_help.yml&title=React%20Markdown%20file%20saving).
GitHub and Bluesky posts are public. Omit document text, file names, paths, credentials and personal details.

[Open the code in LiveCodes](https://livecodes.io/?mode=result&config=https%3A%2F%2Fgotipe.com%2Fexamples%2Freact-markdown-files.json) · [GoTipe on GitHub](https://github.com/veniameen/gotipe)

## Check underline before migrating Markdown

Friday appears twice in this [release note](https://veniameen.github.io/gotipe-react-markdown-example/underline.md).
Save the file as Markdown and open it with **Open .md** in the [browser editor](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown).
The first date still reads `++Friday++`. Only the second, written as `<u>Friday</u>`, appears underlined.

Tick **Review the deadline**, save `note-copy.md` and reopen it. The task should stay checked.
Compare the two files. Only the space inside the checkbox on line 9 should become an `x`.
Both dates keep their original spelling, even though they look different on screen.

If your current editor underlines both dates, preview a few real notes in each editor before migrating.
Check your published page too. A clean diff can miss a change in how a date looks.

## Why did the table paste as text?

Pasting Markdown into a paragraph can leave the pipes and `- [ ]` visible
as text. **Open .md** parses the whole file, including tables and tasks.
If the paste was your last edit, undo it. Save any other work before
switching files.

For a draft from an agent or IDE, save the original source as a UTF-8
`.md` file. Leave out any outer code fence the chat used just to display
the draft. Keep the fences around code that belongs in the document.

Try it with [handoff.md](https://veniameen.github.io/gotipe-react-markdown-example/handoff.md).
Open the file with **Open .md** in the [editor](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown).
Can you tick **Verify owner**? Look for **Docs | Beta** in one cell and
**Jo** in the next. [Check the saved copy](#check-a-table-after-a-task-edit)
before replacing your original.

## Check a table after a task edit

[Move one backslash in LiveCodes](https://livecodes.io/?config=https%3A%2F%2Fveniameen.github.io%2Fgotipe-react-markdown-example%2Ftable.json).
Both files are 118 bytes long. Both tables have two columns. Who owns the release?

```diff
-| Docs \| Beta | Jo |
+| Docs | Beta \| Jo |
```

The backslash makes a pipe part of the cell text. In the first row the owner
is **Jo**. In the second the owner reads **Beta | Jo**. The example deliberately
moves the backslash. Set `moveEscape` to `false` on line 1 to see the result
when only the checkbox changes. Use public samples in LiveCodes.

**Try the same file in React.** Save [the original](https://veniameen.github.io/gotipe-react-markdown-example/handoff.md)
as `handoff.md`. In the [file editor](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown),
choose **Open .md**, tick **Verify owner**, then **Save a copy**. Reopen
`note-copy.md`. Look for **Jo** in the Owner column and a checked task.

Put both files in one folder and open a terminal there. On macOS or Linux,
compare the lines first, then the bytes.

```sh
diff -u "handoff.md" "note-copy.md"
cmp -l "handoff.md" "note-copy.md"
```

The diff should show one changed task and no changed table rows. Both
commands return status 1 when they find differences.
For the original sample, `cmp` should report one difference at byte 23,
from octal `40` (space) to `170` (x). If you use your own file, review the
actual row in your renderer and keep the diff private.

## Follow a link after saving a copy

[Download the two Markdown files](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-linked-notes.zip)
and extract them into a fresh folder. Both tasks in [SIGNOFF.md](samples/SIGNOFF.md)
say **Check the build**. Only the Web build passed.

1. In the [React editor](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown),
   choose **Open .md**, open `SIGNOFF.md`, tick the task under **Web** and select **Save a copy**.
2. Place the new `note-copy.md` beside `SIGNOFF.md` and `RUNBOOK.md`. Keep both originals.
   Compare the copy with `SIGNOFF.md` in your IDE. Desktop should still be unchecked.
   On macOS or Linux, `cmp -l SIGNOFF.md note-copy.md` should report one change at
   byte 68, from a space to `x` (octal `40` to `170`).
3. In your IDE’s Markdown preview, follow **Web deployment** from the copy.
   Look for **Production deployment** in `RUNBOOK.md`. If you preview the copy in
   Downloads, the same link can fail because `./RUNBOOK.md` is relative to the copy.

## Check a heading change before committing

An agent changed **Production** to **Staging** in a heading. The diff looks right.
What happens when someone follows **Jump to deployment**?

1. Follow the link in [the original runbook](samples/RUNBOOK.md).
   Save [runbook.md](https://veniameen.github.io/gotipe-react-markdown-example/runbook.md)
   to your device and open it with **Open .md** in the [React editor](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown).
2. In the **Production deployment** heading, replace only **Production** with
   **Staging**. Select **Save a copy**. Open `note-copy.md` as plain text in your IDE.
3. Look at the first link. It still points to `#production-deployment`.
   [GitHub builds a section link from the heading](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#section-links).
   The new target here is `#staging-deployment`. The YAML title still says
   **Production deployment**, too.

Compare [the reviewed runbook](samples/STAGING.md). Its link and title now match
the new heading. Follow **Jump to deployment** and **Back to the top** on GitHub.

For your own docs, copy the old fragment before the rename. Search for it from
the repository root, including links in other files. Replace the sample fragment
in this command with yours.

```sh
git grep -n -F -- '#production-deployment' -- '*.md' '*.mdx'
```

This checks tracked Markdown and MDX files for literal matches. It can miss
external links and generated navigation. Preview the page in your docs site,
check the title and follow the links you found. Your site may use explicit IDs
or number repeated headings differently. Keep the original until the links work.

## Which task does the agent change?

[Try both edits in LiveCodes](https://livecodes.io/?config=https%3A%2F%2Fveniameen.github.io%2Fgotipe-react-markdown-example%2Fagent-edit.json).
Mobile is blocked. A search for `queued` finds just one task and marks **Web**
ready by mistake. Including the Mobile heading stops the edit. In the example,
change `const mobile = "blocked"` to `const mobile = "queued"`. Console now
shows `ambiguous` for the word alone and `MATCH` for Mobile with its heading.
Use sample text only. LiveCodes loads GoTipe from esm.sh. No AI service is called.

Does your Markdown include the same task inside a code example?
[Download the local target checker](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-target-check.zip) · [SHA-256](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-target-check.zip.sha256).
Extract it and run this with Node.js 24 in the extracted folder.

```sh
node check-target.mjs with-example.md reviewed.json 11
```

The unique match is inside a code block on line 18. Exit 2 flags it for review.
[Check a real returned file](https://github.com/veniameen/gotipe-react-markdown-example/blob/main/agent-edit/CHECK.md#review-a-real-edit)
against the line you intended to change. Files stay local.

### Three Markdown checks

[Download the examples](https://raw.githubusercontent.com/veniameen/gotipe-react-markdown-example/main/markdown-checks/GoTipe-Markdown-checks.zip)
· [SHA-256](https://raw.githubusercontent.com/veniameen/gotipe-react-markdown-example/main/markdown-checks/GoTipe-Markdown-checks.zip.sha256)
· [Read the code](https://github.com/veniameen/gotipe-react-markdown-example/tree/main/markdown-checks)

Open the sensor file in the React editor. Change the outlet limit to 6 and
check that the inlet still says 4. In Node.js, try the same kind of edit
after a new table moves the target. For a smaller test, run the checkbox
example in Yarn and inspect the single byte that changed.

## Use MarkdownFile in your React app

For a React 18+ TypeScript app targeting ES2022 or later, choose one way to add
the component. Both methods include the [MIT notice](LICENSE-MIT) in the file.
Keep it when you copy the component.

**With shadcn/ui**, preview the GitHub item from your app's root.
If you already installed it and [a blank note loses its first edit](#the-first-word-disappears-in-an-empty-file), check your copy before reinstalling.

```sh
npx shadcn@4.24.1 add veniameen/gotipe/markdown-file --dry-run
```

For a new file, run it again without `--dry-run`. If you see `overwrite`,
use `--diff` to review your changes locally and merge them by hand.
The CLI installs the three packages and writes `markdown-file.tsx` under
your components alias. In the example below, change the import to
`import { MarkdownFile } from "./markdown-file";`.

**With npm alone**, copy [MarkdownFile.tsx](src/MarkdownFile.tsx) and install
the three packages. Keep the import as written.

```sh
npm install @gotipe/core@0.1.7 @gotipe/markdown@0.1.4 @gotipe/react@0.1.7
```

Save this as `Notes.tsx` next to the component. In the Next.js App Router,
keep `"use client"` at the top of **Notes.tsx**. This is where the drafts live
and the save callback is created. A Server Component can render
`<Notes activeId="a.md" />` and pass just the file ID.

```tsx
"use client";

import { useState } from "react";
import { MarkdownFile } from "./MarkdownFile";

export function Notes({ activeId }: { activeId: string }) {
  const [files, setFiles] = useState<Record<string, string>>({
    "a.md": "---\r\ntitle: Alpha\r\n---\r\n\r\nDraft A\r\n",
    "b.md": "---\ntitle: Beta\n---\n\nDraft B\n",
  });
  const source = Object.hasOwn(files, activeId) ? files[activeId] : undefined;
  if (source === undefined) return null;

  return (
    <MarkdownFile
      fileId={activeId}
      source={source}
      onSave={(id, text) => setFiles((current) => ({ ...current, [id]: text }))}
    />
  );
}
```

<details>
<summary>Try both files in the Next.js App Router</summary>

In a Next.js 16 app, put `Notes.tsx` next to the file component.
Add a page at `app/switch/page.tsx`. Adjust the import to point to
`Notes.tsx` in your project. This example keeps it in `app/`.

```tsx
import Link from "next/link";
import { Notes } from "../Notes";

type Props = { searchParams: Promise<{ file?: string }> };

export default async function SwitchPage({ searchParams }: Props) {
  const { file } = await searchParams;
  return (
    <main>
      <Link href="/switch?file=a">a.md</Link>{" "}
      <Link href="/switch?file=b">b.md</Link>
      <Notes activeId={file === "b" ? "b.md" : "a.md"} />
    </main>
  );
}
```

Open `/switch` and use the links to move between drafts. The URL carries
only the choice of file. Both drafts stay in the mounted client component.

</details>

Type `1` after **Draft A**. In the parent, switch `activeId` to `"b.md"`,
type `2` after **Draft B**, then switch back. You should see **Draft A1**.
Keep `Notes` mounted throughout. Giving it a new React key or reloading
the page discards both drafts. Each file switch starts a new undo history.

For your own files, wait for the selected file to load before mounting
`MarkdownFile`. Pass an empty string for a new file. Keep its ID stable while typing.
Changing `source` alone leaves the current editor open. If an agent also wrote
the file, [review both versions](#isolate-one-edit-in-a-preview) and
[check the revision when you save](#save-after-an-agent-edits-the-same-plan).

`onSave` gives your app the file ID and the whole Markdown string on each edit.
Your app handles writing to disk. After a write finishes, reopen a disposable
copy and [check the saved bytes](https://github.com/veniameen/gotipe/tree/main/examples/markdown-file#did-your-app-save-the-edit).
See [the limits of source preservation](https://gotipe.com/docs/conversion/markdown/#limits).

[Submit Markdown with FormData](form/README.md) shows how to review the source
and save the same field again. If a diff marks every line as changed, compare
the form value with the multipart and JSON copies before changing the editor.

### Check one edit inside a formatted paragraph

Use the Markdown source `__Send__ Friday. ` with a space after the period.
Replace **Friday** with **Sunday** in the editor. Check that `onSave` receives
`__Send__ Sunday. ` with the original underscores and trailing space. When
two tasks share a label, tick the second one and check which line changed.

[Which Plan did you select?](https://livecodes.io/?config=https%3A%2F%2Fveniameen.github.io%2Fgotipe-react-markdown-example%2Fselection.json)
The second **Plan** starts at position 13 in the editor and 18 in the Markdown.
Set `second` to `false` on line 1 and run again. The carets move from the link
label to the bold word. The filename stays outside both selections.

For a Rust integration, [try the same edit in JS and WASM](https://github.com/veniameen/gotipe-react-markdown-example/tree/main/offsets).
The first character is a rocket emoji. Counting its four UTF-8 bytes as a
position splits the time zone in two. Both editors accept that edit.

The component tries a single replacement at the source position of the edited
word or checkbox. It keeps that spelling only if parsing the result reproduces
the whole document, including nested block IDs, marks and attributes. Edits
that cross formatting boundaries can still rewrite the surrounding block.

With `@gotipe/core@0.1.6`, replacing a selection through an input method in
Firefox could change formatting or a neighboring space. The
[0.1.7 fix](https://github.com/veniameen/gotipe/blob/v0.1.9/packages/core/CHANGELOG.md)
preserves adjacent spaces and the first selected character's formatting.
Compare the saved string before replacing your original.

### Undo changes the Markdown source

[Does an untouched file survive a round trip?](https://livecodes.io/?config=https%3A%2F%2Fveniameen.github.io%2Fgotipe-react-markdown-example%2Fsnapshot.json)
Run the 24-byte example in LiveCodes. Set `keepSnapshot` to `false` and run again.
The heading changes syntax, CRLF becomes LF, and a final newline appears.

[Why did Web change after a Mobile edit?](https://livecodes.io/?config=https%3A%2F%2Fveniameen.github.io%2Fgotipe-react-markdown-example%2Fbreaks.json)
Another writer updated Mobile to 3.4.7. Web still requires 3.4.5.
Run the example with `keepSnapshot` set to `true`. Each `··` in the console stands for
two trailing spaces that force a line break. Set the switch to `false` and run
again. Without the snapshot, the serializer writes a backslash for both
breaks, so Web shows up in the diff too. Use public samples in LiveCodes.
Keep your own files local.

Open a disposable note with `Plan __today__` and no final newline. Select all,
delete, undo and compare the string from `onSave` with the original. Older
copies may save `Plan **today**` or add a newline. Both versions look the same
in the editor.

Compare [MarkdownFile.tsx](src/MarkdownFile.tsx) with your local component.
Keep the opening snapshot when every saved block matches its original ID
and fingerprint in order. Use the latest snapshot for anything else. Test
another edit after undo and check the saved file after reopening it.

### The first word disappears in an empty file

Open a disposable blank note in your app. Type `First` and check the string
passed to `onSave`. Undo once. You should get `"First\n"` and then `""`.
Repeat with only a YAML header. Undo should restore the header and its original
blank lines. Check the saved copy again after closing and reopening it.

If an existing paragraph works but the empty note never calls `onSave`, look
for `content: parsed.doc,` in an older `markdown-file.tsx`. The [two changes](first-edit.patch)
let the editor start its first paragraph and preserve the original bytes on undo.
The component in this example already includes both.
[Compare the first save offline](#check-the-first-line-of-a-new-note) with two local files.

For a customized shadcn component, save your work first. Review the patch and
save it as `first-edit.patch` at your Git root. Replace `src/widgets` with
the directory containing your tracked `markdown-file.tsx`. Check without writing.

```sh
git apply --check --directory=src/widgets first-edit.patch
```

If the check succeeds, run `git apply --directory=src/widgets first-edit.patch`.
Review `git diff -- src/widgets/markdown-file.tsx` and repeat the two edits.
If the check fails, compare [the current component](src/MarkdownFile.tsx)
with yours and keep your own save logic. If the callback was already correct,
[check the bytes your app wrote](https://github.com/veniameen/gotipe/tree/main/examples/markdown-file#did-your-app-save-the-edit).

## Format a word with the keyboard

[Watch the 22-second demo](https://veniameen.github.io/gotipe-react-markdown-example/keyboard.mp4) · [Transcript](https://veniameen.github.io/gotipe-react-markdown-example/keyboard.vtt) · [Open the example](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown)

In a fresh copy of **Release plan**, select **Ship** in **Ship Friday.**
Press **Tab** until **More formatting options** has focus. In this sample on
Chrome for Mac, that takes seven presses, including the task checkbox.

Press **Enter** to open the menu and **Enter** again to apply Strikethrough.
Only **Ship** should be crossed out. **⌘Z** restores the word and keeps it selected.

The clip combines real Chrome captures with added key labels. At 320 CSS pixels
the six controls fit on one row in both themes. The floating toolbar partly covers
the heading above the selected word. The [row styles](https://github.com/veniameen/gotipe/blob/e11c96e0a29517949aac966b626ab21188b7c869/packages/theme/src/theme/overlay.css)
and [width calculation](https://github.com/veniameen/gotipe/blob/e11c96e0a29517949aac966b626ab21188b7c869/packages/block-editor/src/components/formatting/selection-layout.ts)
show how the example handles limited space.

## Run the file editor locally

[Download the Vite file editor (ZIP)](https://veniameen.github.io/gotipe-react-markdown-example/starters/gotipe-vite-react.zip)
([SHA-256](https://veniameen.github.io/gotipe-react-markdown-example/starters/gotipe-vite-react.zip.sha256)).
Extract the archive. Open a terminal in the folder containing `gotipe-vite-react`
and run these commands with Node.js 24 and npm.

```sh
cd gotipe-vite-react
npm install
npm run markdown
```

Look for **Release plan** and **Ship Friday.** If the browser stays closed, append
`?markdown` to the local URL Vite prints. Press **Ctrl+O** (**⌘O** on a Mac)
to open your file. See the [file editor source and shortcuts](https://github.com/veniameen/gotipe/tree/main/examples/vite-react#open-a-markdown-file).

### Open a saved file from a terminal

If you have a plan open in an IDE, save it first. To start on that document
instead of the sample, download [GoTipe for a local file](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-local-note.zip)
and the [SHA-256 checksum](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-local-note.zip.sha256).
Verify the archive, extract it, and run the command below with Node.js 24.2 or
later in the 24.x line. You can disconnect before opening a file. No npm install is needed.

```sh
node gotipe-local-note/open-note.mjs -- "docs/Release plan.md"
```

Replace the example path with a trusted, saved UTF-8 Markdown file up to 1 MiB.
Open the printed address in a browser on the same machine within one minute.
Keep the address private. The launcher serves one snapshot on 127.0.0.1 and
exits after loading the editor. It never writes to the original. Reloading
requires a new command. Try changing the second of two similar tasks and check
the downloaded `note-copy.md` before using it.

The [optional VS Code process task](https://github.com/veniameen/gotipe-react-markdown-example/tree/main/local-note)
passes the active file path as one argument. We tested the process arguments
and browser separately from VS Code. Only saved changes are available.
For a web server, use the separate static build below.

### Host the file editor on a static server

[Download the static editor](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-file-editor.zip)
and its [SHA-256 checksum](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-file-editor.zip.sha256).
Extract the ZIP and serve the contents of `gotipe-file-editor/` over HTTP or HTTPS.
You can put it under a subpath such as `/notes/`. Keep `assets/` and
`licenses.txt` alongside `index.html`. The built app needs no backend, package
manager or query string. To try it locally with Python 3, run this from the
directory containing the two downloads on macOS or Linux.

```sh
shasum -a 256 -c gotipe-file-editor.zip.sha256
unzip gotipe-file-editor.zip
python3 -m http.server 8000 --bind 127.0.0.1 --directory gotipe-file-editor
```

Open `http://127.0.0.1:8000/`. Choose **Open .md**, tick one task, then use
**Save a copy**. Reopen `note-copy.md` and check that only the intended task
changed. The editor reads your file locally. Its optional feedback link opens a
Google Form in a new tab. Keep file contents out of the form.

To build it yourself, run these commands from a clone of
[this repository](https://github.com/veniameen/gotipe-react-markdown-example/tree/main/file-editor)
with Node.js 24 and npm. The separate starter ZIPs above have their own instructions.

```sh
cd file-editor
npm ci --ignore-scripts
npm run build
npm run preview
```

Deploy only `file-editor/dist/`. The GitHub Pages version uses the same
assets and adds social previews and a canonical URL for that site.

## Run it locally

The repository root runs the two-note demo. To edit your own files,
use the [standalone editor](#host-the-file-editor-on-a-static-server).

[Download the Vite project with autosave and tests](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-react-autosave.zip)
and verify its [SHA-256 checksum](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-react-autosave.zip.sha256).
Extract `gotipe-react-autosave.zip` and enter `gotipe-react-autosave`. Run these
commands in that example folder with Node.js 24 and npm. For a clone, use
the repository root.

```sh
npm ci --ignore-scripts
npm run dev
```

Open the local address Vite prints. The two buttons switch between **a.md** and **b.md**.
The JSON below the editor shows the current Markdown strings, including hidden line endings.
At the default address the strings stay in memory. Reloading resets both notes.

1. Append `1` to **Draft A**. Switch to **b.md** and append `2` to **Draft B**.
2. Switch back to **a.md**. You should see **Draft A1**. The second string should still contain **Draft B2**.
3. Check that the first string keeps `title: Alpha` and `\r\n`, the second keeps `title: Beta` and `\n`, and both keep the double underscores.

Run `npm test` to check draft recovery and failure handling. `npm run build` runs the tests, type check and production build. Use `npm run preview` to try that build.

## Try a Markdown editor with autosave

[Open the same two notes with tab autosave](https://veniameen.github.io/gotipe-react-markdown-example/?autosave=tab).
Append `1` to **Draft A** and `2` to **Draft B**, then reload **in the same tab**.
Use sample text only.
Open **b.md** again. The last lines should still say **Draft A1** and **Draft B2**.
You can also compare the two strings below the editor to check the original line endings.

For the [local Vite project](#run-it-locally), add `?autosave=tab` to the address printed by Vite.
The plain address resets both notes on reload. Try both in the same project.

For the three source files in the React guide, use the smaller
[in-memory example, `gotipe-react-markdown.zip`](https://gotipe.com/examples/gotipe-react-markdown.zip)
([SHA-256](https://gotipe.com/examples/gotipe-react-markdown.zip.sha256)).
That ZIP and LiveCodes reset both notes on reload.

[App.tsx](src/App.tsx) passes a file ID and the serialized Markdown to
[tabDrafts.ts](src/tabDrafts.ts) on every edit. Each note gets its own
[sessionStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage)
key for the current text, its opening source and any recovered edits. This uses
extra space. Use small samples. Other pages on the same origin in the same tab
can read this storage. The demo makes no writes to your original files or a server.
If storage fails, copy any unsaved edits before reloading. A fresh, independent
tab starts with the samples. A duplicated tab can inherit a copy.

### What if an agent updates the plan before I reload?

Try this in the [local project](#run-it-locally) with `?autosave=tab` in a fresh tab.

1. In the editor, add ` at 16:30` after **Draft A**. Check the first string below it.
2. In [src/App.tsx](src/App.tsx), change `Draft A` in the opening note to
   `Draft A at 17:00`. Save the source file, then reload the same browser tab.
3. **a.md** shows 17:00. Open **a.md (recovered 1)** to get back to 16:30.
   Edit either note, then reload again. Both edits should still be there.

A matching source restores your draft, even if you cleared the whole file.
If the source changed, the new text opens first. A distinct unfinished edit
gets its own button. An undo back to the original or a draft that already
matches the update needs no duplicate. Older versions of this demo saved
only text, so any differing older draft also appears separately. Once you
save in this version, it reads the new record for that note. Further edits
from an older build stay in its old storage key. If a record is unreadable,
the remaining drafts still open and tab autosave turns off for both notes.

These buttons represent local copies in the tab. The comparison uses the full
Markdown string at load time. Your app still needs to [check the revision on save](#save-after-an-agent-edits-the-same-plan).
Before using this approach in a shared app, scope storage to the signed-in user,
workspace and file. Keep private plans out of the public demo.

[Did both versions survive in your app?](https://github.com/veniameen/gotipe/issues/2)
Say what changed after reloading or where you got stuck. Replies are public.
Leave out document text, file names and paths.

## Why does an empty note still have 24 bytes?

In a fresh tab with autosave on, append `1` to **Draft A**. Check for **Draft A1**
in the JSON below the editor. With the cursor still in the editor, select all and
press Backspace. Reload the tab. The editor is blank. The JSON for **a.md** still reads
`---\r\ntitle: Alpha\r\n---\r\n`. The selection covered the body of the note.
Its YAML header lives in the source snapshot. Six dashes, twelve bytes for
`title: Alpha` and three CRLF pairs account for 24 of the original 52 bytes.

Type `First` in the empty editor and reload again. You should see your word
under the same YAML header in the saved string. To try the first edit in a
file with no header, start with `"a.md": ""` in the local project's `notes`
and use the plain address to avoid loading an older draft.

If **Draft A1** comes back, the app saved your edit but missed the deletion.
Check whether your save handler skips updates when `editor.isEmpty()` is true.
If **Draft A** comes back without the `1`, check that tab autosave is on.

## Start your own project

On the [original repository](https://github.com/veniameen/gotipe-react-markdown-example),
choose **Use this template** → **Create a new repository**. Pick a name and visibility,
then clone your copy. To skip GitHub setup, use the [Vite project ZIP](#run-it-locally).

The workflow in a GitHub template copy installs the locked dependencies and checks the production build.
Only the original repository prepares and publishes the GitHub Pages demo. You can run
your copy locally without setting up Pages. The downloadable project omits the workflow.

## Try a third file

Add this line inside the `notes` object in [src/App.tsx](src/App.tsx), after the `b.md` entry.

```ts
"c.md": "---\ntitle: Gamma\n---\n\n__Keep this too__\n\nDraft C\n",
```

Open **c.md**, append `3` to **Draft C**, then switch to **a.md** and back.
Look for `Draft C3` in the third saved string. The other two strings should stay
unchanged. The extra button comes from the keys in `notes`. The save handler uses
the file ID, so a change goes back to the file it came from.

When you connect your own storage, load each file's source before mounting it.
For an app you already have, [add just the file component](#use-markdownfile-in-your-react-app).

## Where the text goes

- `src/main.tsx` mounts the app. It has a different entry point from the GoTipe starter with the ready block editor.
- `src/App.tsx` owns the two strings. Replace the sample notes and save callback here to connect your own storage.
- `src/MarkdownFile.tsx` creates an editor for each active file ID. It uses the Markdown snapshot from the previous save. Switching files starts a new undo history.

See the [React guide](https://gotipe.com/docs/frameworks/react/?utm_source=github&utm_medium=referral&utm_campaign=react_markdown_example#run-a-react-markdown-editor-in-vite)
and the [limits of source preservation](https://gotipe.com/docs/conversion/markdown/#limits).
For a ready interface with the slash menu and block handles, see
[PageEditor](https://gotipe.com/docs/ui/page-editor/).

[Report the sample result on GitHub](https://github.com/veniameen/gotipe/issues/new?template=example_result.yml&title=React%20Vite%20Markdown%20round%20trip).
Say which browser you used, whether tab autosave was on and which edits survived a reload.

[Check your own Markdown file offline](#check-your-own-markdown-plan) to see whether
a checkbox edit changes anything else. The check leaves the original file alone.

## Check a task in a browser app

[Download the browser module](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-task-copy.zip)
and verify its [SHA-256 checksum](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-task-copy.zip.sha256).
The ZIP includes the GoTipe engine and Markdown parser. You can use the module in
an existing app without installing Node or sending the file to a server.

Try [RELEASE.md](samples/RELEASE.md). Website and Mobile both say “Check the links”.
Pick the Mobile task on line 9. Give the file from your picker to the module.

```js
import { openTaskPlan } from "./browser/task-copy.mjs";

const plan = await openTaskPlan(file);
const result = await plan.setChecked(9, true);
```

Only `ready` returns a Blob in `result.copy`. [Save it separately](browser/README.md)
and pass the reopened file to `await result.matches(reopenedFile)`. The result
should match [CHECKED.md](samples/CHECKED.md). Website should still be unchecked.

For your own file, inspect `plan.tasks` and confirm the line in your editor.
Each edit starts from the opening copy. If another writer saved the file, open
it again before choosing a line. The module has no file picker or storage of its own.

## Check your own Markdown plan

[Download the offline checker, `gotipe-markdown-check.zip`](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip)
and verify its [SHA-256 checksum](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip.sha256).
Extract it into a fresh folder. You can disconnect now.

**To tick a task without installing anything**, open `Open.html` in a desktop
browser. This is the [Vue example](https://veniameen.github.io/gotipe-vue-headless-example/#offline).
Choose a trusted UTF-8 Markdown file up to 1 MiB. Tick a task in `plan.md`.
Press Ctrl+S or Cmd+S and save `plan-copy.md` under a new name. In the same tab,
choose the saved copy. Look for **One byte changed** and check the line number.
Reloading discards the draft. The original stays on disk.

Did the right line change? [Answer one question](https://docs.google.com/forms/d/e/1FAIpQLSd_CdryJMyw_1_iylJK2gUJvXXh-iW1sQ2OmncSuA1cu9CBGg/viewform) without signing in.
For a public reply, sign in to [GitHub](https://github.com/veniameen/gotipe/issues/2)
or [Bluesky](https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i). Say if you tried a sample.
Replies are public. Leave out the document, file names, paths and private text.

**To check a save in memory with Node.js**, try one file or [compare two copies](#replay-your-own-edit).
Only changing a status? [Check one word in your draft](#check-one-word-in-your-draft).
Already edited a tracked file? [Check the change against Git](#check-a-change-against-git).
Did the agent edit it first? [Isolate your change in the preview](#isolate-one-edit-in-a-preview).
If an agent saved a new header, [check your draft against the latest copy](#what-if-an-agent-changed-the-yaml-while-i-was-typing).
[Compare the file your app saved or rebuilt](#did-the-edit-survive-a-rebuild).

Open a terminal in the extracted `gotipe-markdown-check` folder.
We tested the offline ZIP on Node.js 22.24.0, 24.12.0 and 26.15.1.
The editor and parser are included, so you can disconnect. No npm install is needed.

**Start with a local copy.** Replace the quoted path with your UTF-8 file
(up to 1 MiB). This checks two saves in memory without editing the file.

```sh
node scripts/check-plan.mjs "../PLAN.md" --roundtrip
```

Two `PASS` lines cover the unchanged file. To test an actual edit, follow
the checkbox instructions below or [replay one change](#replay-your-own-edit).
Look for three `PASS` lines and check that the intended line was edited.
[Read the result](#read-the-result) or [make a local summary](#describe-a-check-without-quoting-the-document).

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

**For a checkbox**, try the [four lines from the React guide](samples/CHECKLIST.md).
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

### Check AGENTS.md or SKILL.md

What happens to the instructions if you just open the file and save it?
[Download the offline check](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip)
([SHA-256](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip.sha256)).
After extracting, open `Open.html` to [edit a separate copy](#check-your-own-markdown-plan)
in a desktop browser. For the unchanged-file check, open a terminal in
`gotipe-markdown-check`. With Node.js 22, 24 or 26,
replace the path below with a local UTF-8 file up to 1 MiB.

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

[Ask for help on GitHub](https://github.com/veniameen/gotipe/issues/new?template=integration_help.yml&title=Markdown%20instructions)
or [reply on Bluesky](https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i).
Both replies are public. Describe the edit and what needed to stay intact.
Leave out paths, filenames, credentials and document content.

### Try the built-in plan and a paragraph in your own file

To see a successful insertion before choosing a file, run the built-in sample.

```sh
node scripts/check-plan.mjs
```

Run `node scripts/check-plan.mjs --help` (or `-h`) for commands you can copy and
two public places to ask a question. Help works offline and reads no document.

If you already [installed the React project](#run-it-locally), the same commands
work there. To see what goes into the offline ZIP, read the
[build script on GitHub](https://github.com/veniameen/gotipe-react-markdown-example/blob/main/scripts/prepare-offline.mjs).
It bundles the checker with GoTipe and runs the same tests on the extracted copy.

The built-in plan has `start: 16:30` and `id: 0042` inside a nested YAML header.
Expect these three lines.

```text
PASS open and save
PASS one insertion on line 10
PASS reopen and save again
```

To see exactly what changed, open [PLAN.md](samples/PLAN.md) and
[EDITED.md](samples/EDITED.md). In this shorter plan, “Update the schedule.”
becomes “Confirm the schedule.” on line 8. Both files are in the ZIP.

```sh
node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md
```

Look for `PASS your edit on line 8` between the two save checks. The time
`16:30`, ID `0042`, table link and CRLF line endings must all stay intact.
Then [try the same command with your own two files](#replay-your-own-edit).

The [check](scripts/check-plan.mjs) opens the file with the same GoTipe extensions as
the React example, using the headless JavaScript editor in Node. It inserts
`Reviewed ` at the start of the first single-line plain paragraph, compares all
UTF-8 bytes against that one expected change, then parses and saves the result again.
The check runs in memory. It never writes the file, prints its text or uploads it.
Use UTF-8 files up to 1 MiB. Keep private documents out of the hosted demo.

To pick the paragraph on line 12, run `node scripts/check-plan.mjs ../PLAN.md 12`.
If the file has no plain paragraph, you may see a suggestion such as
`SKIP edit. To test this paragraph, pass line 3 after the file path.`
Run `node scripts/check-plan.mjs ../PLAN.md 3` to try that line. It needs to
begin with plain text, for example `Review [the guide](./guide.md) today.`
The script checks the exact line you pick. It adds the prefix before “Review”
and verifies that the link and the rest of the document stay byte-for-byte intact.

### Check a save without edits

A plan with just a heading and checkboxes has no paragraph for the insertion
test. If the checker suggests `--expect`, you can [try one change](#replay-your-own-edit)
in a copy of the paragraph or list. To check whether simply opening and
saving the original would change it, run this from the same folder.

```sh
node scripts/check-plan.mjs ../PLAN.md --roundtrip
```

Look for `PASS open and save` and `PASS reopen and save again`. Both saves
must match the original byte for byte. This checks the headless editor with
its source snapshot. It tells you nothing about a checkbox toggle or how
your app writes to disk.

### Check a change against Git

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

### Check one word in your draft

[Download the offline checker](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip)
and verify its [SHA-256 checksum](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip.sha256).
Extract the ZIP. Open a terminal in the `gotipe-markdown-check` folder.
Use Node.js 22, 24 or 26. You can disconnect now. The ZIP includes GoTipe.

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

### Isolate one edit in a preview

An agent ticked a box in your plan and left the change uncommitted. You opened
the preview and moved the ship date to Monday. A diff against `HEAD` shows both
edits. How do you check just the date?

Try it in [GoTipe](https://gotipe.com/#try-markdown). Replace the entire Markdown
sample with the text below. In **Document**, change just the sentence to
`Ship Monday.` Check that the table still says Friday and the box stays checked.
Undo once. The counter should go from one rewritten line back to zero.

```md
# Release notes

| Item  | Day |
|:---|---:|
| [Draft](./draft.md)  | Friday |

Ship Friday.

- [x] Recheck the [date](./calendar.md)
```

For a private plan, use the [offline checker](#check-your-own-markdown-plan).
Make a scratch folder beside `gotipe-markdown-check`. In it, save two copies
of the file as it looked when you opened it, including the agent’s edit.
Leave `BEFORE.md` alone. Change one word in `PLAN.md`, keeping the line endings
intact. Run this from the scratch folder.

```sh
node "../gotipe-markdown-check/scripts/check-plan.mjs" "BEFORE.md" --expect "PLAN.md" --summary
```

Look for `PASS paragraph wording` between the two save checks. Comparing this
example with the commit from before the checkbox edit gives `SKIP edit` because
two lines changed.

Back in your repository, if the staged file still matches the bytes you opened, use
the [Git command above](#check-a-change-against-git) with `:PLAN.md` in place
of `HEAD:PLAN.md` and `--one-word` in place of `--check 5`. If the agent’s edit
was still unstaged, use the saved copy. No staging or commit is needed.

In an app, check the file on disk again before saving. If it changed while the
preview was open, keep both versions for review. A diff alone can’t tell you
who made an edit.

### Check the first line of a new note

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

### Replay your own edit

Keep the original. In a separate copy, change `- [ ] Cut the release note` to
`- [x] Cut the release note`. Use a task from your own plan if you have one.
Keep the encoding, line endings and everything outside the brackets unchanged.
Run this from the extracted folder, replacing the paths with yours.

```sh
node scripts/check-plan.mjs ../PLAN.md --expect ../EDITED.md
```

GoTipe changes the task's checked state in memory. For a one-line file, expect
`PASS your edit on line 1` between the two save checks. Unchecking works too.
Choose one single-line task or subtask. The checker compares every
byte with your copy, reopens the result and compares again. Neither file changes.
Keep file paths out of public reports.

Does your list contain both `- [ ] Ship` and `- Notes`? GoTipe keeps that list
as read-only Markdown. A change inside it gives **SKIP**. Use `--roundtrip`
to check an unchanged save. If you also want to try a toggle, use a separate
checklist made entirely of tasks. That result covers only the separate file.

In a paragraph, change plain text on one source line. The word can come
[after a link](#check-agentsmd-or-skillmd). In a single-line top-level list
item, change one plain word. For example, start with these two tasks.

```md
- [ ] Ask **Sam** about [the build](./build.md).
- [x] Ask **Sam** about [the build](./build.md).
```

Change just the second “Ask” to “Tell” in the copy. Look for
`PASS your edit on line 2`. The two-file check uses the position of the change
even when the labels repeat. It also works with bullets and numbered lists.
For a wording change, keep the marker, checkbox, formatting and link destinations intact. Nested and
multiline list items, identical copies and changes to multiple lines give **SKIP**.
The one-file insertion test still needs a single-line paragraph.

Several changes within the same plain text count as one
replacement from the first difference to the last. A pass covers that replacement
only. A mismatch beside `__bold__` can mean the installed writer changed the
underscores to stars.

### Catch an extra second after a rebuild

The draft passed. Why did the next diff include a timestamp?
[Watch the 26-second comparison](https://veniameen.github.io/gotipe-react-markdown-example/rebuild.mp4) · [Captions](https://veniameen.github.io/gotipe-react-markdown-example/rebuild.vtt)
The video shows excerpts from the four sample checks below. Both links open online.

[Download the checker ZIP](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip) ([SHA-256](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip.sha256)).
Extract it and open a terminal in `gotipe-markdown-check`. Use Node.js 22, 24 or 26.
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

### Did the edit survive a rebuild?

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

### What if an agent changed the YAML while I was typing?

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

### Did the agent check the right box?

An agent can find the only occurrence of `queued` and still change the wrong
task. [Watch it happen in 27 seconds](https://veniameen.github.io/gotipe-react-markdown-example/anchor.mp4)
or [replay two suggestions offline](https://github.com/veniameen/gotipe-react-markdown-example/tree/main/agent-edit).

[Run both proposals in the browser](#which-task-does-the-agent-change).

The next example checks the result of an edit already made.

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

What about `--check 10`? That line only exists in the newer file. The checker skips
the edit because it looks up the task in the original.
[Compare both runs](https://veniameen.github.io/gotipe-react-markdown-example/task-lines.png)
in a transcript of the sample commands with AI-assisted annotations.

For your own files, choose the task in the **original** and count from line 1,
including YAML and blank lines. Put the draft after `--expect` and the copy with
only the YAML change after `--latest`. Use `--uncheck` to verify a cleared box.

```sh
node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md" --latest "../LATEST.md" --check 9 --summary
```

Replace 9 with the original line number. The checker replays one edit in memory.
It never writes the three files. If the body on disk changed too, compare both
drafts with the original before you save.

### Keep typing during a save

You change “Update” to “Confirm” and click Save. Before the reply arrives,
you change it again to “Review”. If the app replaces the draft with the first
reply, “Review” disappears.

[Download the React project](#run-it-locally). After the install step on
Node.js 24, run the storage tests. They use synthetic plans and SQLite.

```sh
node --test scripts/plan-store.test.mjs
```

- With one writer, the next save uses the revision returned for “Confirm”.
  The stored plan ends up with “Review”. Undo during a save works too,
  even when it takes the file back to an empty string.
- With two writers, an agent moves the meeting from 16:30 to 17:00 while
  the first reply is in transit. The second save stops at a conflict.
  [The test](scripts/plan-store.test.mjs) saves a separate recovery copy
  and reopens the database. The shared plan reads “Confirm” at 17:00.
  The draft reads “Review” at 16:30. Both keep the UTF-8 BOM and CRLF.

**Try your own storage.** Keep one [session](src/openPlan.ts) per open file
across renders. Call `openPlan(opened, write)` with the opening `id`, `revision`
and `text`. Your async `write({ id, revision }, text)` must check and update
the revision atomically, as in [planStore.save](scripts/plan-store.mjs).
Return `{ status: "saved", file }` with the new revision and exact text, or
`{ status: "conflict" }` if the revision changed. Reject on storage errors.
Pass `session.onSave` to `MarkdownFile`. It only updates the draft.
Call `session.flush()` on Save or from your autosave timer.

Before closing, check that the awaited result is `"clean"` and
`session.dirty` is still false. Another edit can arrive after the reply.
On `"conflict"` or a rejected save, keep `session.text` accessible. Your app
must store the recovery copy if it needs to survive closing. Read the current
version before deciding what to keep. Start a fresh session and remount the
editor after that review. The browser demo still uses tab memory or session storage.

### Save after an agent edits the same plan

You reviewed the change to 17:00. Before you click Save, the agent moves the
meeting again, to 18:00. Saving the reviewed copy would put 17:00 back.

[Watch both saves fail in 30 seconds](https://veniameen.github.io/gotipe-react-markdown-example/two-saves.mp4) · [English captions for the save test](https://veniameen.github.io/gotipe-react-markdown-example/two-saves.vtt)

In this test, a second SQLite connection simulates the agent. GoTipe edits
the Markdown. The Node.js app checks the revision before replacing the plan.
The hosted browser editor does not run this database.

[Set up the Vite project](#run-it-locally) with Node.js 24 and run this from its
root. You only need the install step. The smaller offline checker ZIP has no database.

```sh
node --test scripts/plan-store.test.mjs
```

The [test](scripts/plan-store.test.mjs) opens two connections to a temporary SQLite
database. After the first conflict it saves your draft separately and closes both
connections. On reopening, your draft still says “Confirm” at 16:30. The shared
plan says “Update” at 17:00. The second stale save fails too. Only after a fresh
review does the test save “Confirm” at 18:00. It checks every byte and removes
the temporary database. Node may print an experimental SQLite warning.

**In your app**, pass a Node SQLite connection to
[`planStore(db)`](scripts/plan-store.mjs). With `const store = planStore(db)`,
open an existing record with `const opened = store.read(id)`. Keep its ID and
revision together with its text. The `onSave` prop of `MarkdownFile` gives you
the local draft on each edit.

When the author clicks Save, have the host call `store.save(opened, draft)`.
The SQL update checks both the ID and the original revision in one statement.

- On `saved`, keep the returned revision for that file. Keep any edits made
  while the save was in flight.
- On `conflict`, keep the draft, load the current copy and review the difference.
  Substituting the newest revision and retrying the old text can lose an edit.

This protects rows when every writer uses the same store. It cannot stop
another program writing to a plain `.md` file. The browser demo still keeps
its notes in the tab.

[How did your own save go?](https://github.com/veniameen/gotipe/issues/new?template=integration_help.yml&title=Markdown%20save%20conflict)
Which edits survived reopening? A sentence is enough. This is public.
Omit file names, paths, private text and credentials.

### Read the result

- **0** — both saves matched in `--roundtrip` mode, or all requested comparisons passed for an edit.
  With `--saved`, look for a fourth line, `PASS saved file`.
- **1** — review the first unexpected difference. Byte and line numbers start at 1.
  For example, try a paragraph containing `Next ![[map]]`. Editing it can escape
  the brackets. Keep the original file until you have checked the diff.
- **2** — the check could not finish. Follow the suggestion after `SKIP edit.`
  For instance, your editor may have converted CRLF to LF while saving one word.
  Make a fresh copy with the original line endings, final newline and UTF-8 byte
  order mark (BOM) if present. A line number selects a paragraph. For a list
  item, change one plain word or toggle one checkbox in a copy and use `--expect`.
  For identical files, use `--roundtrip` to test an unchanged save.

### Describe a check without quoting the document

For a short local summary, add `--summary` at the end of any file check.
Use `node scripts/check-plan.mjs "../PLAN.md" --roundtrip --summary` for
two saves without edits. To compare a change with your own copy, run

```sh
node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md" --summary
```

For a successful two-file checkbox edit you should see

```text
GoTipe Markdown [sample / own file]
PASS open and save
PASS checkbox toggle
PASS reopen and save again
```

**The timestamp looks the same. Why did the edit skip?** A visual editor
can display `[03:12]` while saving `\[03:12\]`. If you also changed a word,
`--expect` sees both changes. Compare the raw Markdown on the line it names.
To isolate the word, edit a fresh copy in source mode and keep the original
brackets. Check the result again. **REVIEW** on the second try means GoTipe
itself saved different bytes. Keep the original until you inspect the diff.

A full **PASS** means the checker reopened the result in memory. Your files on disk
stay unchanged. For a checklist, confirm the label on the original line.
If you also saved a copy in your app, reopen that copy and inspect the diff.

After **PASS** or **REVIEW** on your own file, an interactive terminal offers
two public reply links. If the checker misses a checkbox or cannot replay an
edit, you may see the GitHub link after the **SKIP** hint. Try the hint first.
Nothing opens or sends automatically. Use `--summary` to hide links and positions.

If the diff surprises you, one sentence is enough. For example,

> I changed a weekday and the bold markers moved inside a link on another line.

We can try to reproduce that with invented text. You keep the file.

The summary omits paths, document text and positions. If you see **REVIEW**,
run again without `--summary` to find the difference locally. The script sends
nothing. If you choose to share a result, keep either “sample” or “own file”
and add one sentence about your goal and whether you achieved it.

[Reply in the existing GitHub thread](https://github.com/veniameen/gotipe/issues/2) (sign-in required)
or [reply on Bluesky](https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i).
Both replies are public.
Omit file names, paths, private text and credentials.

## License and disclosure

The example source and the GoTipe packages it uses are MIT licensed. See [LICENSE-MIT](LICENSE-MIT).
Prepared by the GoTipe project with AI assistance.

[codi-task]: https://codi.link/PG1haW4gaWQ9InJvb3QiPjwvbWFpbj48cHJlIGlkPSJyZXN1bHQiPlRpY2sgdGhlIHRhc2suIEtlZXAgdGhlIGxpbmsgaW50YWN0LjwvcHJlPjxzY3JpcHQgdHlwZT0iaW1wb3J0bWFwIj57ImltcG9ydHMiOnsicmVhY3QiOiJodHRwczovL2VzbS5zaC9yZWFjdEAxOS4zLjEiLCJyZWFjdC9qc3gtcnVudGltZSI6Imh0dHBzOi8vZXNtLnNoL3JlYWN0QDE5LjMuMS9qc3gtcnVudGltZSIsInJlYWN0LWRvbSI6Imh0dHBzOi8vZXNtLnNoL3JlYWN0LWRvbUAxOS4zLjE/ZXh0ZXJuYWw9cmVhY3QiLCJyZWFjdC1kb20vY2xpZW50IjoiaHR0cHM6Ly9lc20uc2gvcmVhY3QtZG9tQDE5LjMuMS9jbGllbnQ/ZXh0ZXJuYWw9cmVhY3QiLCJAZ290aXBlL2Jsb2NrLWVkaXRvciI6Imh0dHBzOi8vZXNtLnNoL0Bnb3RpcGUvYmxvY2stZWRpdG9yQDAuMS43P2J1bmRsZSZleHRlcm5hbD1yZWFjdCxyZWFjdC1kb20ifX08L3NjcmlwdD4KPHNjcmlwdCB0eXBlPSJtb2R1bGUiPgovLyBVc2Ugc2FtcGxlIHRleHQgb25seS4gVGljayB0aGUgdGFzayB0byBzZWUgdGhlIE1hcmtkb3duLgovLyBDaGFuZ2UgRnJpZGF5IHRvIE1vbmRheSBoZXJlIGFuZCB0cnkgYWdhaW4uCmltcG9ydCB7IGNyZWF0ZUVsZW1lbnQgfSBmcm9tICJyZWFjdCIKaW1wb3J0IHsgY3JlYXRlUm9vdCB9IGZyb20gInJlYWN0LWRvbS9jbGllbnQiCmltcG9ydCB7IFBhZ2VFZGl0b3IgfSBmcm9tICJAZ290aXBlL2Jsb2NrLWVkaXRvciIKCmNvbnN0IG1hcmtkb3duID0gIiMgUmVsZWFzZSBwbGFuXG5cbi0gWyBdIFNoaXAgRnJpZGF5XG5cbltTcGVjXShodHRwczovL2dvdGlwZS5jb20vKSIKY3JlYXRlUm9vdChkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCIjcm9vdCIpKS5yZW5kZXIoCiAgY3JlYXRlRWxlbWVudChQYWdlRWRpdG9yLCB7CiAgICBtYXJrZG93biwKICAgIGhvc3Q6IHtyZXNvbHZlQXNzZXQ6ICgpID0+IG51bGx9LAogICAgb25DaGFuZ2UodmFsdWUpIHsKICAgICAgY29uc3QgZXhwZWN0ZWQgPSBtYXJrZG93bi5yZXBsYWNlKCJbIF0iLCAiW3hdIikKICAgICAgY29uc3Qgc3RhdHVzID0gdmFsdWUgPT09IGV4cGVjdGVkID8gIk9ubHkgdGhlIGNoZWNrYm94IGNoYW5nZWQuIgogICAgICAgIDogdmFsdWUgPT09IG1hcmtkb3duID8gIk9yaWdpbmFsIHJlc3RvcmVkLiIgOiAiQ2hlY2sgdGhlIG90aGVyIGVkaXRzLiIKICAgICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvcigiI3Jlc3VsdCIpLnRleHRDb250ZW50ID0gc3RhdHVzICsgIlxuIiArIHZhbHVlCiAgICB9CiAgfSkKKQo8L3NjcmlwdD4=%7CQGltcG9ydCAiaHR0cHM6Ly9lc20uc2gvQGdvdGlwZS90aGVtZUAwLjEuNy9iYXNlLmNzcyI7CkBpbXBvcnQgImh0dHBzOi8vZXNtLnNoL0Bnb3RpcGUvdGhlbWVAMC4xLjcvdGhlbWUuY3NzIjsKYm9keSB7IGJhY2tncm91bmQ6IHZhcigtLWd0LXBhZ2UtYmcpOyBjb2xvcjogdmFyKC0tZ3QtdGV4dCk7IH0=%7C
