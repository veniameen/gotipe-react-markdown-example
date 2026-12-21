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
  "tools:",
  "  docs:",
  "    start: 16:30",
  "    id: 0042",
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

function lineBreaks(text) {
  return text.match(/\r\n?|\n/g)?.length ?? 0;
}

function lineAt(source, offset) {
  return 1 + lineBreaks(source.slice(0, offset));
}

function lineStart(snapshot, requested) {
  let start = snapshot.bom.length;
  if (requested > 1) {
    let line = 1;
    for (const match of snapshot.text.matchAll(/\r\n?|\n/g)) {
      if (++line === requested) {
        start = match.index + match[0].length;
        break;
      }
    }
    if (line < requested) return -1;
  }
  // Snapshot ranges begin after indentation. Compare those spaces on save too.
  while (snapshot.text[start] === " ") start++;
  return start;
}

function paragraph(doc, snapshot, requested) {
  // Compute the insertion point from the input, independently of serialization.
  // Never guess a cursor position inside markup, lists or multiline blocks.
  const ranges = new Map(snapshot.blocks.map((block) => [block.id, block]));
  const start = requested === undefined ? undefined : lineStart(snapshot, requested);
  let suggestion;
  for (const block of doc.blocks) {
    if (block.type !== "paragraph") continue;
    const run = block.content?.[0];
    const range = ranges.get(block.id);
    if (!range || run?.marks?.length || !run?.text?.trim()) continue;
    if (start !== undefined && range.start !== start) continue;
    const raw = snapshot.text.slice(range.start, range.end);
    if (/[\r\n]/.test(raw) || !raw.startsWith(run.text)) continue;
    const plain = block.content.length === 1 && raw === run.text;
    if (plain || requested !== undefined) {
      const line = lineAt(snapshot.text, range.start);
      return { target: { blockId: block.id, line, start: range.start, text: run.text } };
    }
    // A formatted line can change on save. Let the caller choose it explicitly.
    suggestion ??= lineAt(snapshot.text, range.start);
  }
  return { suggestion };
}

// Match one simple link at the first differing byte. Never print the label or destination.
function movedBoldMarkers(expected, saved, offset) {
  const link = /^\*\*\[([^\[\]\\*`\r\n]+)\]\(([^()\\\s]+)\)\*\*/u.exec(expected.toString("utf8", offset));
  return link && saved.toString("utf8", offset, offset + Buffer.byteLength(link[0])) === `[**${link[1]}**](${link[2]})`;
}

function compare(stage, expected, actual, summary, editLine) {
  const result = Buffer.from(actual);
  const target = Buffer.from(expected);
  if (result.equals(target)) {
    console.log("PASS", stage);
    return true;
  }
  let offset = 0;
  while (offset < target.length && target[offset] === result[offset]) offset++;
  const line = lineAt(expected, target.subarray(0, offset).toString().length);
  if (summary) {
    const where = editLine === undefined ? "" : line === editLine ? " on the same line" : " on another line";
    console.log("REVIEW", stage, "first unexpected difference" + where);
  } else {
    console.log("REVIEW", stage, "first unexpected difference at byte", offset + 1, "on line", line);
    if (editLine !== undefined && movedBoldMarkers(target, result, offset)) {
      console.log("Here the bold markers moved inside a link label. Check the rest of the paragraph too.");
    }
  }
  return false;
}

function listEntry(snapshot, range, row, item, part, index, line) {
  if (!item || item.children.length) return;
  const raw = snapshot.text.slice(range.start + row.start, range.start + row.end);
  if (/[\r\n]/.test(raw)) return;

  // Use the parsed task's source row. Labels can repeat or contain literal boxes.
  if (item.type === "todoItem" && typeof item.attrs.checked === "boolean") {
    const marker = /^[-+*][ \t]+\[([ xX])\]/.exec(raw);
    if (marker && (marker[1] !== " ") === item.attrs.checked) {
      const start = range.start + row.start + marker[0].length - 2;
      if (index === undefined || index === start) {
        return { blockId: item.id, line, start, kind: "checkbox", checked: item.attrs.checked };
      }
    }
  }

  const run = item.content?.[0];
  if (!run?.text?.trim() || run.marks?.length) return;
  // Use only an exact mapping for the first plain run. The list marker and
  // checkbox are outside it, even when two rows have identical text.
  if (!part?.exact || part.textTo !== run.text.length) return;
  const start = range.start + part.mdFrom;
  if (snapshot.text.slice(start, range.start + part.mdTo) !== run.text) return;
  return { blockId: item.id, line, start, text: run.text, kind: item.type };
}

// With an index, only the row containing the edit can match. Without one,
// look for a possible next step, without choosing an edit for the caller.
function* listTargets({ doc, snapshot }, index, line) {
  const ranges = new Map(snapshot.blocks.map((block) => [block.id, block]));
  for (const list of doc.blocks) {
    if (!["bulletList", "orderedList", "todoList"].includes(list.type)) continue;
    const range = ranges.get(list.id);
    if (!range || (index !== undefined && (index < range.start || index > range.end))) continue;
    const items = new Map(list.children.map((item) => [item.id, item]));
    const starts = new Map();
    for (const part of range.segments) {
      if (part.textFrom === 0 && !starts.has(part.blockId)) starts.set(part.blockId, part);
    }
    for (const row of range.tree.children) {
      if (index !== undefined && (index < range.start + row.start || index > range.start + row.end)) continue;
      const target = listEntry(snapshot, range, row, items.get(row.id), starts.get(row.id), index, line);
      if (target) yield target;
      if (index !== undefined) return;
    }
  }
}

function listTarget(parsed, index, line) {
  return listTargets(parsed, index, line).next().value;
}

// A mixed list can contain a literal checkbox without an editable task node.
function readOnlyListAt({ doc, snapshot }, offset) {
  if (offset === undefined) return false;
  const range = snapshot.blocks.find(
    (block) => block.type === "markdownRaw" && block.start <= offset && offset <= block.end,
  );
  return range && doc.blocks.some((b) => b.id === range.id && b.attrs.kind === "list");
}

// Keep at most five nearest rows in source order. Ties favor the earlier row.
// When the requested line is outside the file, start at the top as before.
function taskHint(parsed, requested, summary) {
  const { doc, snapshot } = parsed;
  const anchor = !summary && lineStart(snapshot, requested) < 0 ? 1 : requested;
  const lines = [];
  let previous = 0;
  let line = 1;
  let canEditListText = false;
  for (const target of listTargets(parsed)) {
    if (target.kind !== "checkbox") {
      canEditListText = true;
      continue;
    }
    if (summary) return "Choose a single-line task in a top-level checklist. " +
      "Run locally without --summary to see nearby checkbox line numbers.";
    // The parser visits rows in source order. Count each line break only once.
    line += lineBreaks(snapshot.text.slice(previous, target.start));
    previous = target.start;
    if (line === requested) continue;
    if (lines.length === 5) {
      if (Math.abs(line - anchor) >= Math.abs(lines[0] - anchor)) break;
      lines.shift();
    }
    lines.push(line);
  }
  if (lines.length) {
    const label = lines.length === 1 ? "line" : "lines";
    return `Check task ${label} ${lines.join(", ")}. Use --toggle with the line you intended.`;
  }
  const fallback = "No eligible checkbox found. Use --roundtrip to check a save without edits.";
  const { target, suggestion } = paragraph(doc, snapshot);
  return canEditListText || target || suggestion
    ? fallback + " For a wording change, use --expect with an edited copy."
    : fallback;
}

// A soft break can be two source bytes but only one editor character.
// Map a change in a wrapped paragraph through both files' source snapshots.
function wrappedText({ doc, snapshot }, index, line) {
  const range = snapshot.blocks.find((r) => r.type === "paragraph" && r.start <= index && index <= r.end);
  if (!range || !/[\r\n]/.test(snapshot.text.slice(range.start, range.end))) return;
  const part = range.segments.find((p) => p.exact && p.blockId === range.id &&
    range.start + p.mdFrom <= index && index <= range.start + p.mdTo);
  if (!part) return;
  const start = range.start + part.mdFrom;
  const text = snapshot.text.slice(start, range.start + part.mdTo);
  if (!text.trim() || /[\r\n]/.test(text) || part.textTo - part.textFrom !== text.length) return;
  const block = doc.blocks.find((b) => b.id === range.id);
  let base = 0;
  for (const run of block?.content ?? []) {
    const offset = part.textFrom - base;
    if (offset >= 0 && offset < run.text.length) {
      // Link labels and bold words can have exact mappings too.
      if (run.marks?.length || run.text.slice(offset, offset + text.length) !== text) return;
      return { blockId: range.id, start, line, text, offset: part.textFrom };
    }
    base += run.text.length;
  }
}

function replayTarget(parsed, index, line) {
  return paragraph(parsed.doc, parsed.snapshot, line).target ??
    listTarget(parsed, index, line) ?? wrappedText(parsed, index, line);
}

// Define the expected bytes from the selected source line alone. plannedEdit
// still requires a parsed top-level task and applies the change via the editor.
function toggledCopy(snapshot, line) {
  const start = lineStart(snapshot, line);
  if (start < 0) return;
  const marker = /^[-+*][ \t]+\[([ xX])\]/.exec(snapshot.text.slice(start));
  if (!marker) return;
  const at = start + marker[0].length - 2;
  const next = marker[1] === " " ? "x" : " ";
  return snapshot.text.slice(0, at) + next + snapshot.text.slice(at + 1);
}

function firstDifference(source, draft) {
  let index = 0;
  while (index < source.length && source[index] === draft[index]) index++;
  return index;
}

// The expected copy is a byte-level reference. Only the original goes into the editor.
function plannedEdit(parsed, draft, index) {
  const source = parsed.snapshot.text;
  if (index === source.length && index === draft.length) return;
  const line = lineAt(source, index);
  const desired = parseMarkdown(draft);
  const target = replayTarget(parsed, index, line);
  const next = replayTarget(desired, index, line);
  if (!target || !next || target.kind !== next.kind) return;
  if (target.start !== next.start || target.offset !== next.offset) return;
  if (target.kind === "checkbox") {
    if (target.checked === next.checked || source.slice(index + 1) !== draft.slice(index + 1)) return;
    return { target, checked: next.checked };
  }
  if (target.text === next.text) return;

  const before = target.text;
  const after = next.text;
  // Everything outside the two plain runs must be identical, including the BOM,
  // indentation, markup and line endings. Never paste changed markup as text.
  const tail = source.slice(target.start + before.length);
  if (index < target.start || tail !== draft.slice(next.start + after.length)) return;
  const { from, to, text } = replacement(before, after);
  const offset = target.offset ?? 0;
  return { target, from: offset + from, to: offset + to, text };
}

// Only diagnose the two inputs after replay was declined. Never normalize
// a file to make an edit eligible or include its text in the message.
function skippedEditHint(parsed, draft, changedAt) {
  const source = parsed.snapshot.text;
  if (source === draft) {
    return "The files are identical. Use --roundtrip to check a save without edits.";
  }
  if (source.startsWith("\ufeff") !== draft.startsWith("\ufeff")) {
    const option = source.startsWith("\ufeff") ? "with" : "without";
    return `The byte order mark changed. Save the copy as UTF-8 ${option} BOM.`;
  }
  if (/[\r\n]$/.test(source) !== /[\r\n]$/.test(draft)) {
    return /[\r\n]$/.test(source)
      ? "Restore the missing final newline in the copy."
      : "Remove the extra final newline from the copy.";
  }

  // Compare one line at a time, keeping CRLF together and checking mixed endings.
  const line = /([^\r\n]*)(\r\n?|\n|$)/g;
  const before = source.matchAll(line);
  const after = draft.matchAll(line);
  let changedLines = 0;
  let firstEndingChange;
  for (;;) {
    const a = before.next().value;
    const b = after.next().value;
    if (!a || !b) {
      if (a || b) return "The line count changed. Keep the same lines and edit one paragraph or list item.";
      break;
    }
    if (a[1] !== b[1]) changedLines++;
    if (a[2] !== b[2]) firstEndingChange ??= a[2];
  }
  if (firstEndingChange) {
    const name = { "\r\n": "CRLF", "\n": "LF", "\r": "CR" }[firstEndingChange];
    return `Keep the original line endings. The first changed one was ${name}.`;
  }
  if (changedLines > 1) return "Text changed on multiple lines. Change plain text on just one line.";
  if (readOnlyListAt(parsed, changedAt)) {
    return "This list is read-only in GoTipe. Try --roundtrip to check it unchanged. " +
      "To test a toggle, use a separate checklist with no plain bullets.";
  }
  return "Try one plain word on a paragraph line, the leading plain text of a single-line top-level item, or one task checkbox.";
}

// Select a single span. Use UTF-16 offsets, widening the selection if a shared
// prefix or suffix ends in the middle of an emoji or combining sequence.
function replacement(before, after) {
  let from = 0;
  while (from < before.length && before[from] === after[from]) from++;
  let to = before.length;
  let end = after.length;
  while (to > from && end > from && before[to - 1] === after[end - 1]) {
    to--;
    end--;
  }

  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const a = segmenter.segment(before);
  const b = segmenter.segment(after);
  function start(parts, offset) {
    return parts.containing(offset)?.index ?? offset;
  }
  function extra(parts, offset) {
    const group = parts.containing(offset);
    if (!group || group.index === offset) return 0;
    return group.index + group.segment.length - offset;
  }
  from = Math.min(start(a, from), start(b, from));
  // One side may group the common suffix differently, e.g. a flag emoji.
  for (;;) {
    const more = Math.max(extra(a, to), extra(b, end));
    if (!more) break;
    to += more;
    end += more;
  }
  return { from, to, text: after.slice(from, end) };
}

const insertion = "Reviewed ";

function applyEdit(editor, { target, checked, from = 0, to = 0, text = insertion }) {
  const { blockId } = target;
  if (target.kind === "checkbox") {
    return editor.chain().setBlockAttrs(blockId, { checked }).run();
  }
  const selection = from === to
    ? { type: "cursor", blockId, offset: from }
    : { type: "text", blockId, from, to };
  return editor.chain().setSelection(selection).insertText(text).run();
}

function checkReopen(editor, saved, expected, summary) {
  const reopened = parseMarkdown(saved);
  editor.setContent(reopened.doc);
  const again = serializeMarkdown(editor.getJSON(), reopened.snapshot);
  return compare("reopen and save again", expected, again.text, summary) ? 0 : 1;
}

function editLabel(target) {
  if (target.kind === "checkbox") return "checkbox toggle";
  return target.kind ? "list item wording" : "paragraph wording";
}

async function check(source, { requested, draft, toggle, roundtrip = false, summary = false } = {}) {
  const parsed = parseMarkdown(source);
  const editor = await createHeadlessEditor({ extensions: [FullPreset, rawBlock, rawMark] });
  try {
    editor.setContent(parsed.doc);
    const opened = serializeMarkdown(editor.getJSON(), parsed.snapshot);
    if (summary) console.log("GoTipe Markdown [sample / own file]");
    if (!compare("open and save", source, opened.text, summary)) return 1;
    if (roundtrip) return checkReopen(editor, opened.text, source, summary);

    const reference = toggle ? toggledCopy(parsed.snapshot, toggle) : draft;
    const changedAt = reference === undefined ? undefined : firstDifference(source, reference);
    const replay = toggle !== undefined || draft !== undefined;
    let edit;
    if (!replay) edit = paragraph(parsed.doc, parsed.snapshot, requested);
    else if (reference !== undefined) edit = plannedEdit(parsed, reference, changedAt);
    if (replay && (!edit || (toggle && edit.target.kind !== "checkbox"))) {
      const hint = toggle
        ? (readOnlyListAt(parsed, changedAt) ? "This list is read-only in GoTipe. " : "") + taskHint(parsed, toggle, summary)
        : skippedEditHint(parsed, reference, changedAt);
      if (summary) console.log("SKIP edit.", hint);
      else console.error("SKIP edit.", hint);
      return 2;
    }
    const { target, suggestion } = edit;
    if (!target) {
      const item = requested === undefined && !suggestion && listTarget(parsed);
      if (summary) {
        const hint = suggestion
          ? "Run without --summary to see a suggested paragraph line locally."
          : item?.kind === "checkbox"
            ? "No plain paragraph. Use --toggle for a task or --roundtrip for an unchanged save."
            : "Choose a single-line paragraph or use --roundtrip for an unchanged save.";
        console.log("SKIP edit.", hint);
        return 2;
      }
      if (item) {
        const hint = item.kind === "checkbox"
          ? "Try --toggle LINE with the row number of one task checkbox, or compare an edited copy."
          : "In a copy, change one word at the start of a top-level list item. Keep the marker and formatting.";
        console.error(
          "SKIP edit. No plain paragraph. Use --roundtrip to check saving without edits.\n" +
          hint + "\n" +
          "Replace both paths in this command.\n" +
          "node scripts/check-plan.mjs ../PLAN.md --expect ../EDITED.md",
        );
        return 2;
      }
      console.error(
        suggestion
          ? `SKIP edit. To test this paragraph, pass line ${suggestion} after the file path.`
          : "SKIP edit. Choose a single-line plain paragraph or use --roundtrip to check saving without edits.",
      );
      return 2;
    }
    const { start, line } = target;
    if (!applyEdit(editor, edit)) {
      if (summary) console.log("REVIEW editor declined the", editLabel(target));
      else console.error("REVIEW editor declined the edit");
      return 1;
    }
    const saved = serializeMarkdown(editor.getJSON(), opened.snapshot);
    const expected = reference ?? (source.slice(0, start) + insertion + source.slice(start));
    const label = toggle ? "checkbox toggle" : replay ? "your edit" : "one insertion";
    const brief = !replay ? "paragraph insertion (one file)"
      : toggle ? "checkbox toggle (one file)" : editLabel(target);
    const stage = summary ? brief : `${label} on line ${line}`;
    if (!compare(stage, expected, saved.text, summary, line)) return 1;

    return checkReopen(editor, saved.text, expected, summary);
  } finally {
    editor.destroy();
  }
}

function readPlan(file) {
  const stat = statSync(file);
  if (!stat.isFile() || stat.size > 1024 * 1024) {
    console.error("Choose a regular Markdown file up to 1 MiB.");
    return;
  }
  const bytes = readFileSync(file);
  if (!isUtf8(bytes) || bytes.includes(0)) {
    console.error("Choose UTF-8 Markdown without NUL bytes.");
    return;
  }
  return bytes.toString();
}

const usage = "Usage: node scripts/check-plan.mjs [file.md [line-number | --roundtrip | --toggle line | --expect edited.md] [--summary]]";
const comparisonExample = "node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md";
const checklistExample = "node scripts/check-plan.mjs samples/CHECKLIST.md --toggle 4";
const helpLinks = [
  "https://github.com/veniameen/gotipe/issues/new?template=integration_help.yml&title=Markdown%20plan%20check",
  "https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i",
];

function showHelp() {
  console.log([
    "Check a Markdown edit locally with GoTipe (Node.js 24).",
    usage,
    "",
    "Check one task in the four-line sample. Your file stays unchanged.",
    checklistExample,
    "",
    "If you miss the row, look for nearby task lines. No eligible checkbox?",
    "Try --roundtrip for a save without edits, or check a wording change as below.",
    "",
    "Compare two included files. Only line 8 should change.",
    comparisonExample,
    "",
    "Use your own UTF-8 files up to 1 MiB. Replace the quoted paths below.",
    "Try a one-word insertion in a paragraph. A line number selects it.",
    'node scripts/check-plan.mjs "../PLAN.md"',
    'node scripts/check-plan.mjs "../PLAN.md" 12 --summary',
    "Save twice without editing",
    'node scripts/check-plan.mjs "../PLAN.md" --roundtrip',
    "Use the task line in the current file, counting from 1. Line 4 may now hold another task.",
    'node scripts/check-plan.mjs "../PLAN.md" --toggle 4',
    "In a fresh copy, toggle one top-level checkbox or edit a plain word in a wrapped paragraph.",
    "For a single-line paragraph or top-level list item, edit the first word.",
    "Keep everything else, including line endings, then compare both files.",
    'node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md"',
    "Append --summary to omit file names, text and positions. Say if you used your own file.",
    "For local line suggestions on SKIP, run again without --summary.",
    "",
    "The checker reads locally. It never writes or uploads your files.",
    "Check results   0 passed   1 review the edit or diff   2 incomplete",
    "See README.md for examples and limits.",
    "",
    "Need help? Say what should stay intact and whether you used a sample or your own file.",
    "Replies are public. Omit file names, paths, private text and credentials.",
    ...helpLinks,
  ].join("\n"));
}

async function main(args, summary) {
  if (!args.length && !summary) return check(sample);
  if (!summary && args.length === 1 && ["--help", "-h"].includes(args[0])) {
    showHelp();
    return 0;
  }
  const [file, option, value] = args;
  const isPath = (s) => Boolean(s) && !["-h", "--help", "--summary", "--expect", "--toggle", "--roundtrip"].includes(s);
  const roundtrip = option === "--roundtrip" && args.length === 2;
  const validLine = (s) => /^[1-9]\d*$/.test(s) && Number.isSafeInteger(Number(s));
  const byLine = args.length === 2 && validLine(option);
  const replay = option === "--expect" && isPath(value) && args.length === 3;
  const toggle = option === "--toggle" && validLine(value) && args.length === 3;
  if (!isPath(file) || (args.length > 1 && !byLine && !replay && !roundtrip && !toggle)) {
    console.error(usage);
    return 2;
  }
  const source = readPlan(file);
  if (source === undefined) return 2;
  if (toggle) return check(source, { toggle: Number(value), summary });
  if (replay) {
    const draft = readPlan(value);
    return draft === undefined ? 2 : check(source, { draft, summary });
  }
  return check(source, { requested: byLine ? Number(option) : undefined, roundtrip, summary });
}

const args = process.argv.slice(2);
const summary = args.at(-1) === "--summary";
if (summary) args.pop();
try {
  process.exitCode = await main(args, summary);
} catch (error) {
  // Error text can contain a private path or a fragment of the input.
  if (error?.code !== "ENOENT") {
    console.error("Check failed. Verify the input and installed versions.");
  } else if (args[1] === "--expect" && (error.path === args[0] || error.path === args[2])) {
    const hint = error.path === args[0] ? "Original file not found. Check the path before --expect."
      : "Edited copy not found. Check the path after --expect.";
    console.error(hint, "Relative paths start in the current folder. Quote paths with spaces.");
    if (!summary) console.error("To try the two included files, run\n" + comparisonExample);
  } else {
    console.error("File not found.");
    if (args[1] === "--toggle" && !summary) {
      console.error("Replace the example path with your file, or try the included checklist.\n" + checklistExample);
    }
  }
  process.exitCode = 2;
}

if (!summary && process.exitCode !== 0) console.error("For examples and help, run node scripts/check-plan.mjs --help");

// Keep summaries, redirected output, help and the bundled exercises quiet.
const input = args[0];
if (!summary && input && !["-h", "--help"].includes(input) && process.exitCode < 2 &&
    process.stdout.isTTY && process.stderr.isTTY &&
    !/(?:^|[\\/])samples[\\/](CHECKLIST|INDENTED|PLAN|EDITED)\.md$/i.test(input)) {
  let question = "Did the edit work for your task? What needed to stay intact?";
  if (process.exitCode === 1) {
    question = "Need help with the difference? Describe what changed using a made-up example.";
  } else if (args[1] === "--roundtrip") {
    question = "This checked saving without edits. What edit do you want to try?";
  } else if (args[1] === "--toggle") {
    question = "Is this still the task you meant? If it moved, tick it in a fresh copy and use --expect.";
  }
  console.error(question);
  console.error("Optional public reply. Omit file names, paths, private text and credentials.");
  console.error(helpLinks.join("\n"));
}
