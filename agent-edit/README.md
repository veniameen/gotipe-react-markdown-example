# The only match was in the wrong section

[Watch the 27-second example](https://veniameen.github.io/gotipe-react-markdown-example/anchor.mp4) · [English captions](https://veniameen.github.io/gotipe-react-markdown-example/anchor.vtt)

An agent is supposed to mark the Mobile review ready. It asks to replace
`queued` with `ready`. The file changes before the suggestion arrives.

| When the edit arrives | Web review | Mobile review | What the short edit does |
| --- | --- | --- | --- |
| First draft | Absent | queued | Changes Mobile |
| A teammate adds Web | queued | queued | Stops with `ambiguous` |
| Mobile gets blocked | queued | blocked | Changes Web |

The last row is the trap. [The first proposal](first.json) matches exactly once.
GoTipe returns `ok: true`. The app should reject that candidate because it
targets Web. The demo prints the result in memory and never saves it.

## Run it offline

[Download the example](https://raw.githubusercontent.com/veniameen/gotipe-react-markdown-example/main/agent-edit/GoTipe-agent-edit.zip) · [SHA-256](https://raw.githubusercontent.com/veniameen/gotipe-react-markdown-example/main/agent-edit/GoTipe-agent-edit.zip.sha256)

Extract the ZIP. Open the extracted folder in a terminal with Node.js 24.
The ZIP includes the runtime. In a source checkout, run `npm ci --ignore-scripts`
once in the `agent-edit` folder first.

```sh
node demo.mjs
node --test replay.test.mjs
```

Look for `WRONG ROW`. That's the demo's explanation of a successful
text match. For the [second proposal](reviewed.json), the agent put the
Mobile heading and the status label in `before`.

```js
const edit = {
  before: "## Mobile review\n\nStatus: ",
  quote: "queued",
  after: ".\n",
  text: "ready"
};
```

In the blocked revision, GoTipe returns `missing`. Try the same proposal
on the earlier file where both reviews are queued. Web stays queued,
Mobile becomes ready and Casey remains the owner. After parsing and
serializing, all 104 bytes match the expected CRLF file.

## Did the agent change a code example?

[Download the target checker](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-target-check.zip) · [SHA-256](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-target-check.zip.sha256) · [Instructions](CHECK.md)

This separate ZIP accepts your own file and a JSON proposal. No package install.
Try the same proposal on two files. In the first plan, Mobile becomes ready on
line 11. In the second, the only match is inside a fenced example on line 18.
Run the commands below from the extracted **target checker** directory.

```sh
node check-target.mjs release.md reviewed.json 11 returned.md
node check-target.mjs with-example.md reviewed.json 11
```

Expect exit 0 and then exit 2. A source checkout with installed packages
also supports both commands. The ZIP additionally supplies a 95-byte file for
the [round trip through React](CHECK.md#try-a-round-trip-in-the-react-editor).
The original replay ZIP above still contains the five-case demo.

## Before you save

Duplicate the complete Mobile section and the longer match becomes
ambiguous too. The tests cover this case with LF and CRLF. Review the
target, then save only if the stored revision is still the one you checked.
If it changed, reload it and review the edit again.

[Check a real file in React](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown)
with a trusted Markdown copy up to 1 MiB. On desktop, open it with Ctrl+O,
edit one task and save a separate copy with Ctrl+S. On Mac use ⌘.
That editor lets you check a manual change. It does not run an agent.

This AI-assisted example replays two recorded agent responses on synthetic
files. It uses GoTipe suggestions 0.1.4, Markdown 0.1.4 and core 0.1.7 under MIT.
No live model or API key is involved.
