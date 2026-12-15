import { isUtf8 } from "node:buffer";
import { readFileSync, statSync } from "node:fs";
import { defineExtension } from "@gotipe/core";
import { FullPreset } from "@gotipe/core/presets";
import { createHeadlessEditor } from "@gotipe/core/server";
import { markdownRawNodeSpec, parseMarkdown, serializeMarkdown } from "@gotipe/markdown";

// Match the schema used by src/MarkdownFile.tsx. Storage belongs to the host.
const rawBlock = defineExtension({ name: "markdownRaw", nodes: [markdownRawNodeSpec] });
const rawMark = defineExtension({
  name: "mdRaw",
  marks: [{ name: "mdRaw", attrs: {}, rank: 90 }],
});

const sample = [
  "---",
  "name: release-check",
  "tools:",
  "  docs:",
  "    mode: local",
  "---",
  "",
  "# Release checklist",
  "",
  "Check the deployment guide.",
  "",
  "* Read [the guide](./guide.md)",
  "* Run the tests",
  "",
  "***",
  "",
  "| Step   | Time |",
  "| :----- | ---: |",
  "| Build  |   15 |",
  "",
  "```sh",
  "npm test",
  "```",
  "",
].join("\r\n");

function lineAt(source, offset) {
  return 1 + (source.slice(0, offset).match(/\r\n?|\n/g)?.length ?? 0);
}

function paragraph(doc, snapshot, requested) {
  const starts = [0];
  for (const match of snapshot.text.matchAll(/\r\n?|\n/g))
    starts.push(match.index + match[0].length);
  if (requested !== undefined && requested > starts.length) return undefined;
  // Compute the expected edit from the input, independently of serialization.
  // Avoid guessing at cursor positions inside markup, lists or multiline blocks.
  const ranges = new Map(snapshot.blocks.map((block) => [block.id, block]));
  for (const block of doc.blocks) {
    if (block.type !== "paragraph" || block.content?.length !== 1) continue;
    const run = block.content[0];
    const range = ranges.get(block.id);
    if (!range || run.marks?.length || !run.text.trim() || /[\r\n]/.test(run.text)) continue;
    if (snapshot.text.slice(range.start, range.end) !== run.text) continue;
    if (
      requested !== undefined &&
      range.start !== starts[requested - 1] + (requested === 1 ? snapshot.bom.length : 0)
    )
      continue;
    return { blockId: block.id, line: lineAt(snapshot.text, range.start), start: range.start };
  }
}

function compare(stage, expected, actual) {
  const result = Buffer.from(actual);
  const target = Buffer.from(expected);
  if (result.equals(target)) {
    console.log("PASS", stage);
    return true;
  }
  let offset = 0;
  while (offset < target.length && target[offset] === result[offset]) offset++;
  const line = lineAt(expected, target.subarray(0, offset).toString().length);
  console.log("REVIEW", stage, "first unexpected difference at byte", offset + 1, "on line", line);
  return false;
}

async function check(source, requested) {
  const parsed = parseMarkdown(source);
  const editor = await createHeadlessEditor({ extensions: [FullPreset, rawBlock, rawMark] });
  try {
    editor.setContent(parsed.doc);
    const opened = serializeMarkdown(editor.getJSON(), parsed.snapshot);
    if (!compare("open and save", source, opened.text)) return 1;

    const target = paragraph(parsed.doc, parsed.snapshot, requested);
    if (!target) {
      console.error(
        "SKIP edit. Choose a single-line plain paragraph outside a list, heading or code block.",
      );
      return 2;
    }
    const prefix = "Reviewed ";
    const ok = editor
      .chain()
      .setSelection({ type: "cursor", blockId: target.blockId, offset: 0 })
      .insertText(prefix)
      .run();
    if (!ok) {
      console.error("REVIEW editor declined the insertion");
      return 1;
    }
    const saved = serializeMarkdown(editor.getJSON(), opened.snapshot);
    const expected = source.slice(0, target.start) + prefix + source.slice(target.start);
    if (!compare(`one insertion on line ${target.line}`, expected, saved.text)) return 1;

    const reopened = parseMarkdown(saved.text);
    editor.setContent(reopened.doc);
    const again = serializeMarkdown(editor.getJSON(), reopened.snapshot);
    return compare("reopen and save again", expected, again.text) ? 0 : 1;
  } finally {
    editor.destroy();
  }
}

async function main(args) {
  const [file, line] = args;
  if (
    args.length > 2 ||
    (line !== undefined && (!/^[1-9]\d*$/.test(line) || !Number.isSafeInteger(Number(line))))
  ) {
    console.error("Usage: node scripts/check-plan.mjs [file.md [line-number]]");
    return 2;
  }
  if (file === undefined) return check(sample);
  const stat = statSync(file);
  if (!stat.isFile() || stat.size > 1024 * 1024) {
    console.error("Choose a regular Markdown file up to 1 MiB.");
    return 2;
  }
  const bytes = readFileSync(file);
  if (!isUtf8(bytes) || bytes.includes(0)) {
    console.error("Choose UTF-8 Markdown without NUL bytes.");
    return 2;
  }
  return check(bytes.toString(), line === undefined ? undefined : Number(line));
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  // Error text can contain a private path or a fragment of the input.
  console.error(
    error?.code === "ENOENT"
      ? "File not found."
      : "Check failed. Verify the input and installed versions.",
  );
  process.exitCode = 2;
}
