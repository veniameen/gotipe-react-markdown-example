# Did the agent change the task or the example?

Open a terminal in the extracted ZIP. Use Node.js 24. No package install or API key.
The checker reads local files. It prints positions and a verdict, leaves the files
alone and makes no network requests.

## Try the same reply twice

An agent wants to replace a queued Mobile review with a ready one. The first
plan has the task on line 11. The second has a blocked task there and a
perfect copy of the old text in a code fence.

~~~sh
node check-target.mjs release.md reviewed.json 11 returned.md
node check-target.mjs with-example.md reviewed.json 11
~~~

The first run prints TARGET and confirms the bytes. The second prints
REVIEW inside codeBlock (line 18) and exits 2. That stop is intentional.
A unique text match was inside an example.

## Try a round trip in the React editor

Open [the file editor](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown)
on a desktop. Press Ctrl+O and choose walk.md. On Mac use Command. Change
the last word “footbridge” to “gate” without touching the leaf. Save a copy
with Ctrl+S or Command+S. Put that copy alongside walk.md as my-copy.md.

~~~sh
node check-target.mjs walk.md walk-edit.json 8 my-copy.md
~~~

Expected size after editing is 89 bytes, down from 95. Another “footbridge”
lives in YAML. The comparison also catches a changed BOM, a final newline,
lost trailing spaces and rewritten line endings. Undo and save a separate
copy to compare with walk.md. Redo and compare with walk-after.md.

## Review a real edit

Pick the intended line yourself on the exact source revision, counting from 1.
Check its section. Create edit.json with four strings, using the exact nearby
text in your own file. This example replaces a word in a plain paragraph.

~~~json
{"before":"Status: ","quote":"queued","after":".","text":"ready"}
~~~

~~~sh
node check-target.mjs original.md edit.json 11 returned.md
~~~

Use regular UTF-8 files up to 1 MiB each. Keep private text on your machine.
Omit returned.md to check the location alone. For a clearer comparison, request
one replacement at a time. Never run code from an agent reply as part of this test.

- 0 means the single-line replacement hit the chosen plain paragraph. With a
  returned file, all its bytes also match the proposed edit.
- 2 means review the target or returned bytes. Nested blocks, formatted text
  and multiline paragraphs are outside this example.
- 1 means check the input files, line number or proposal format.

If the context starts with a complete ATX heading line, the check compares
the source from that heading through the start of the replaced text. A short
proposal without a heading can match in the wrong section if your line number
is stale. TARGET cannot confirm intent, dialect-specific syntax or the latest
stored revision. Review the diff before saving. Check the revision again
when writing.

[Report what happened](https://docs.google.com/forms/d/e/1FAIpQLSd_CdryJMyw_1_iylJK2gUJvXXh-iW1sQ2OmncSuA1cu9CBGg/viewform)
if you tried your own task. No file, names or private details, please.

This AI-assisted example uses GoTipe suggestions and Markdown 0.1.4 with
core 0.1.7 under MIT. The checks around the proposed edit belong to this
example application. Run its tests with node --test target.test.mjs.
