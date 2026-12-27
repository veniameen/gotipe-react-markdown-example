# Make a copy with one Markdown checkbox changed

A release plan has two tasks named “Check the links”. One belongs to Website
on line 6 and one to Mobile on line 9. Try checking Mobile. A successful edit
changes one space to an `x` on line 9. The Website task, YAML and line endings
must survive the edit and a second save after reopening.

## Add it to an existing browser app

[Download the browser module](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-task-copy.zip)
and verify its [SHA-256 checksum](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-task-copy.zip.sha256).
From the ZIP, put `browser/task-copy.mjs` and `browser/task-copy.d.mts` beside
your code. Keep `NOTICES.txt` with the distribution. Serve the module with your app.
The ZIP bundles GoTipe. The source checkout imports the packages from npm.

Pass a File from your editor's existing file picker to `openTaskPlan`.
Start with `samples/RELEASE.md` from the ZIP. Inspect the line and its heading
in your editor before selecting it. Here the intended line is 9.

```js
import { openTaskPlan } from "./task-copy.mjs";

export async function prepareDownload(file, line, checked) {
  const plan = await openTaskPlan(file);
  const result = await plan.setChecked(line, checked);
  if (result.status !== "ready") return result;
  const url = URL.createObjectURL(result.copy);
  return {
    status: "ready",
    url,
    matches: result.matches,
    dispose: () => URL.revokeObjectURL(url),
  };
}
```

For the sample, call `const result = await prepareDownload(file, 9, true)`.
When `result.status === "ready"`, set the `href` of your download link to
`result.url` and its `download` attribute to `"plan-copy.md"`. Save to a new
file. When you remove the link, call `result.dispose()` to release the URL.
Discard stale results if the user switches files while the check is running.

Open the downloaded copy with your picker and call
`await result.matches(reopenedFile)`. For the example, `samples/CHECKED.md` should
match and the original should fail. Comparing the in-memory Blob alone
cannot tell you what reached disk.

## Use your own plan

Read `plan.tasks` to find eligible rows and their current state. Each entry
contains just `line` (one-based, including YAML and blank lines) and `checked`.
Check the parent of a nested task. Pass the selected line and a boolean to
`plan.setChecked(line, checked)`. Use `false` to clear a task.

| Status | What to do |
| --- | --- |
| `ready` | Save `copy` separately. Use `matches` to compare every byte of the reopened file. |
| `missing` | Check the selected line. A box in a code fence or a quote is not a task. |
| `unchanged` | This task already has that state in the original. |
| `review` | No copy. Check `stage` for the step that disagreed with the expected edit. |

Only `ready` includes a copy. Every call starts from the same opening bytes.
For the next edit, open the last saved file as a new plan. If an agent changed
the file, read it again and confirm the intended line before editing. The
module cannot check a disk revision on its own.

Use UTF-8 Markdown up to 1 MiB. An unreadable file, invalid UTF-8, NUL bytes,
invalid arguments or an editor error can reject a call. Handle the error in
your app. The module reads only the Blob you pass in. It makes no requests,
writes no files and stores no drafts. Your host controls storage and analytics.

[Ask about an integration](https://github.com/veniameen/gotipe/issues/new?template=integration_help.yml&title=Markdown%20task%20copy).
What happened when you reopened your own copy? If it stopped earlier, which
step did you reach? The issue is public. Omit file names, paths, contents
and customer details.
