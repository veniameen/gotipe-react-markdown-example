import { checkboxHint, draftHeaderHint, showSavedDifference, showComparisonPractice, showHelp, showSkippedEditHelp, showNextStep, showTaskLines } from "./terminal-hints.mjs";
import { listRows } from "./list-rows.mjs";
import { checklistExample, isTaskAction, firstDifferentByte, lineBreaks, readInputs, intentMismatch } from "./plan-input.mjs";
import { changedOneWord, firstParagraph, hasParagraphWord, plainTarget } from "./plain-text.mjs";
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

function compare(stage, expected, actual, summary, editLine, editKind) {
  const result = Buffer.from(actual);
  const target = Buffer.from(expected);
  if (result.equals(target)) {
    console.log("PASS", stage);
    return true;
  }
  const offset = firstDifferentByte(target, result);
  const line = lineAt(expected, target.subarray(0, offset).toString().length);
  if (summary) {
    const where = editLine === undefined ? "" : line === editLine ? " on the same line" : " on another line";
    console.log("REVIEW", stage, "first unexpected difference" + where);
  } else {
    console.log("REVIEW", stage, "first unexpected difference at byte", offset + 1, "on line", line);
    const hint = editKind === "checkbox" && checkboxHint(target, result, offset);
    if (hint) console.log(hint);
    else if (editKind === "first") {
      console.log("Compare the final newline and its line ending with the original file's format.");
    } else if (editLine !== undefined && movedBoldMarkers(target, result, offset)) {
      console.log("Here the bold markers moved inside a link label. Check the rest of the paragraph too.");
    }
  }
  return false;
}

function listEntry(snapshot, range, { row, item, checkboxOnly }, part, index, line) {
  const source = snapshot.text.slice(range.start + row.start, range.start + row.end);
  const raw = item.children.length ? source.replace(/(?:\r\n?|\n)[ \t]*$/, "") : source;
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

  if (checkboxOnly) return;
  const target = plainTarget(snapshot, range, item, part, line);
  if (target) return { ...target, kind: item.type };
}

function firstPlainOffset(item) {
  let offset = 0;
  for (const run of item.content ?? []) {
    if (!run.marks?.length && run.text.trim()) return offset;
    offset += run.text.length;
  }
}

// With an index, only the row containing the edit can match. Without one,
// look for a possible next step, without choosing an edit for the caller.
function* listTargets({ doc, snapshot }, index, line) {
  const ranges = new Map(snapshot.blocks.map((block) => [block.id, block]));
  for (const list of doc.blocks) {
    if (!["bulletList", "orderedList", "todoList"].includes(list.type)) continue;
    const range = ranges.get(list.id);
    if (!range || (index !== undefined && (index < range.start || index > range.end))) continue;
    // A hint can use the first plain run. A replay must use the changed one.
    const hints = index === undefined
      ? new Map(list.children.map((item) => [item.id, firstPlainOffset(item)])) : undefined;
    const segments = new Map();
    for (const part of range.segments) {
      if (hints ? part.textFrom !== hints.get(part.blockId) : !covers(range, part, index)) continue;
      if (!segments.has(part.blockId)) segments.set(part.blockId, part);
    }
    const offset = index === undefined ? undefined : index - range.start;
    for (const entry of listRows(list, range.tree, offset)) {
      const target = listEntry(snapshot, range, entry, segments.get(entry.item.id), index, line);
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

// Use the same parsed rows for discovery and recovery after a missed line.
// Measure each source interval once, including blank lines and front matter.
function* numberedRows(parsed) {
  let previous = 0;
  let line = 1;
  for (const target of listTargets(parsed)) {
    if (target.kind !== "checkbox") {
      yield target;
      continue;
    }
    line += lineBreaks(parsed.snapshot.text.slice(previous, target.start));
    previous = target.start;
    yield { ...target, line };
  }
}

// Keep at most five nearest rows in source order. Ties favor the earlier row.
// When the requested line is outside the file, start at the top as before.
function taskHint(parsed, requested, summary, intent) {
  const { snapshot } = parsed;
  const anchor = !summary && lineStart(snapshot, requested) < 0 ? 1 : requested;
  const lines = [];
  let canEditListText = false;
  for (const { kind, line } of numberedRows(parsed)) {
    if (kind !== "checkbox") {
      canEditListText = true;
      continue;
    }
    if (summary) return "Choose a single-line task in a checklist. " +
      "Run locally without --summary to see nearby checkbox line numbers.";
    if (line === requested) continue;
    if (lines.length === 5) {
      if (Math.abs(line - anchor) >= Math.abs(lines[0] - anchor)) break;
      lines.shift();
    }
    lines.push(line);
  }
  if (lines.length) {
    const label = lines.length === 1 ? "line" : "lines";
    const option = intent ? (intent.checked ? "--check" : "--uncheck") : "--toggle";
    return `Check task ${label} ${lines.join(", ")}. Use ${option} with the line you intended.`;
  }
  const fallback = "No eligible checkbox found. Use --roundtrip to check a save without edits.";
  return canEditListText || hasParagraphWord(parsed)
    ? fallback + " For a wording change, use --expect with an edited copy."
    : fallback;
}

function covers(range, part, index) {
  return part.exact && range.start + part.mdFrom <= index && index <= range.start + part.mdTo;
}

function paragraphTarget({ doc, snapshot }, index, line) {
  const range = snapshot.blocks.find((r) => r.type === "paragraph" && r.start <= index && index <= r.end);
  if (!range) return;
  const part = range.segments.find((p) => p.blockId === range.id && covers(range, p, index));
  const block = doc.blocks.find((b) => b.id === range.id);
  return plainTarget(snapshot, range, block, part, line);
}

function replayTarget(parsed, index, line) {
  return paragraphTarget(parsed, index, line) ?? listTarget(parsed, index, line);
}

// Define the expected bytes from the selected source line alone. plannedEdit
// still requires a parsed task and applies the change via the editor.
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
  const oneWord = changedOneWord(before, after, index - target.start);
  const spansWords = /\S\s+\S/u.test(before.slice(from, to)) || /\S\s+\S/u.test(text);
  return { target, from: offset + from, to: offset + to, text, oneWord, spansWords };
}

// Only diagnose the inputs after replay was declined. Never normalize
// a file to make an edit eligible or include its text in the message.
function skippedEditHint(parsed, draft, changedAt, persisted) {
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
  let differentCount = false;
  let firstEndingChange;
  for (;;) {
    const a = before.next().value;
    const b = after.next().value;
    if (!a || !b) {
      differentCount = Boolean(a || b);
      break;
    }
    if (a[1] !== b[1]) changedLines++;
    if (a[2] && b[2] && a[2] !== b[2]) firstEndingChange ??= a[2];
  }
  if (firstEndingChange) {
    const name = { "\r\n": "CRLF", "\n": "LF", "\r": "CR" }[firstEndingChange];
    return `Keep the original line endings. The first changed one was ${name}.`;
  }
  const header = draftHeaderHint(parsed.snapshot, draft, persisted);
  if (header) return header;
  if (!parsed.doc.blocks.length) {
    return "Keep the original header and blank lines. Append a single plain line without formatting.";
  }
  if (differentCount) return "The line count changed. Keep the same lines and edit one paragraph or list item.";
  if (changedLines > 1) return "Text changed on multiple lines. Change plain text on just one line.";
  if (readOnlyListAt(parsed, changedAt)) {
    return "This list is read-only in GoTipe. Try --roundtrip to check it unchanged. " +
      "To test a toggle, use a separate checklist with no plain bullets.";
  }
}

function copyHint(source, draft, index, summary) {
  const where = summary ? "" : "The first difference is on line " + lineAt(source, index) + ". ";
  // Describe just the first mismatch. Never unescape a file to force a replay.
  const bracket = (ch) => ch === "[" || ch === "]";
  const added = bracket(source[index]) && draft.startsWith("\\" + source[index], index);
  const removed = bracket(draft[index]) && source.startsWith("\\" + draft[index], index);
  if (added || removed) {
    return where + "The edited copy " + (added ? "adds" : "removes") + " a backslash before a square bracket. " +
      "Try the wording change on a fresh copy in raw Markdown. Keep the original brackets and escaping.";
  }
  return where + "Try one plain word in a single-line top-level item or paragraph line, or toggle one task checkbox.";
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
  if (target.kind === "first") return "first paragraph";
  if (target.kind === "checkbox") return "checkbox toggle";
  return target.kind ? "list item wording" : "paragraph wording";
}

async function check(source, options = {}, onSkip) {
  const { requested, draft, toggle, intent, roundtrip = false, summary = false } = options;
  const parsed = parseMarkdown(source);
  const editor = await createHeadlessEditor({ extensions: [FullPreset, rawBlock, rawMark] });
  try {
    // Match MarkdownFile. With no body, keep the editor's initial paragraph.
    if (parsed.doc.blocks.length) editor.setContent(parsed.doc);
    const initial = editor.getJSON();
    const opened = serializeMarkdown(initial, parsed.snapshot);
    if (summary) console.log("GoTipe Markdown [sample / own file]");
    if (!compare("open and save", source, opened.text, summary)) return 1;
    if (roundtrip) return checkReopen(editor, opened.text, source, summary);

    const reference = toggle ? toggledCopy(parsed.snapshot, toggle) : draft;
    const changedAt = reference === undefined ? undefined : firstDifference(source, reference);
    const replay = toggle !== undefined || draft !== undefined;
    let edit;
    if (!replay) edit = paragraph(parsed.doc, parsed.snapshot, requested);
    else if (reference !== undefined) {
      edit = parsed.doc.blocks.length
        ? plannedEdit(parsed, reference, changedAt)
        : firstParagraph(parsed.snapshot, parseMarkdown(reference), initial.blocks[0]);
    }
    const mismatch = intent && edit ? intentMismatch(edit, intent, summary) : undefined;
    if (replay && (!edit || mismatch || (toggle && edit.target.kind !== "checkbox"))) {
      const hint = mismatch || (toggle
        ? (readOnlyListAt(parsed, changedAt) ? "This list is read-only in GoTipe. " : "") + taskHint(parsed, toggle, summary, intent)
        : skippedEditHint(parsed, reference, changedAt, options.persisted));
      const message = hint ?? copyHint(source, reference, changedAt, summary);
      if (summary) console.log("SKIP edit.", message);
      else console.error("SKIP edit.", message);
      if ((toggle && !mismatch) || !hint) onSkip?.();
      return 2;
    }
    const { target, suggestion } = edit;
    if (!target) {
      if (!parsed.doc.blocks.length && requested === undefined) {
        const hint = "SKIP edit. Add one plain line to a copy, then use --expect to check the first paragraph.";
        if (summary) console.log(hint);
        else console.error(hint);
        return 2;
      }
      const item = requested === undefined && !suggestion && listTarget(parsed);
      const start = requested === undefined ? undefined : lineStart(parsed.snapshot, requested);
      const wording = !suggestion && !item && hasParagraphWord(parsed, start);
      if (summary) {
        const hint = suggestion
          ? "Run without --summary to see a suggested paragraph line locally."
          : item?.kind === "checkbox"
            ? "No plain paragraph. Use --toggle for a task or --roundtrip for an unchanged save."
            : item || wording
              ? "Use --expect with a copy to check one plain word or --roundtrip for an unchanged save."
              : "Choose a single-line paragraph or use --roundtrip for an unchanged save.";
        console.log("SKIP edit.", hint);
        return 2;
      }
      if (item || wording) {
        const hint = wording
          ? "In a copy, change one plain word in the paragraph. Keep line breaks and formatting."
          : item.kind === "checkbox"
            ? "Try --toggle LINE with the row number of one task checkbox, or compare an edited copy."
            : "In a copy, change one plain word in a single-line top-level list item. Keep the marker and formatting.";
        console.error(
          "SKIP edit. No single-line insertion here. Use --roundtrip to check saving without edits.\n" +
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
    const { start } = target;
    const line = target.kind === "first" ? lineAt(reference, start) : target.line;
    if (!applyEdit(editor, edit)) {
      if (summary) console.log("REVIEW editor declined the", editLabel(target));
      else console.error("REVIEW editor declined the edit");
      return 1;
    }
    const saved = serializeMarkdown(editor.getJSON(), opened.snapshot);
    const expected = reference ?? (source.slice(0, start) + insertion + source.slice(start));
    const label = toggle || target.kind === "first" ? editLabel(target) : replay ? "your edit" : "one insertion";
    const brief = !replay ? "paragraph insertion (one file)"
      : toggle ? "checkbox toggle (one file)" : editLabel(target);
    const action = intent?.planned ? "planned word" : intent?.oneWord ? "one word"
      : intent ? (intent.checked ? "checkbox checked" : "checkbox unchecked") : undefined;
    const origin = intent?.headerShift ? ` (original line ${line - intent.headerShift})` : "";
    const stage = summary ? (action ?? brief) : `${action ?? label} on line ${line}${origin}`;
    if (!compare(stage, expected, saved.text, summary, line, target.kind)) return 1;

    const result = checkReopen(editor, saved.text, expected, summary);
    if (!summary && result === 0 && edit.spansWords) {
      console.error("The change spans words. Check the diff or add --one-word to require a single word replacement.");
    }
    return result;
  } finally {
    editor.destroy();
  }
}

async function main(args, summary) {
  if (!args.length && !summary) return check(sample);
  if (!summary && args.length === 1 && ["--help", "-h"].includes(args[0])) {
    showHelp();
    return 0;
  }
  const inputs = await readInputs(args);
  if (!inputs) return 2;
  if (inputs.taskLines) return showTaskLines(numberedRows(parseMarkdown(inputs.source)), summary);
  const { source, ...options } = inputs;
  const onSkip = interactive && !summary ? () => showSkippedEditHelp(args) : undefined;
  const result = await check(source, { ...options, summary }, onSkip);
  if (options.persisted === undefined) return result;
  if (result !== 0) {
    // A copy from another writer can match even when this replay fails.
    const relation = options.persisted === options.draft ? "match" : "differ from";
    console.error(`Saved bytes ${relation} the expected output. The edit was not verified.`);
    return result;
  }

  // All inputs are strictly decoded UTF-8. Equality includes the BOM, line endings
  // and, with --latest, the updated header combined with the approved body.
  if (options.persisted !== options.draft) {
    showSavedDifference(source, options.draft, options.persisted, summary);
    return 1;
  }
  console.log("PASS saved file");
  return 0;
}

const args = process.argv.slice(2);
const summary = args.at(-1) === "--summary";
if (summary) args.pop();
const interactive = process.stdout.isTTY && process.stderr.isTTY;
try {
  process.exitCode = await main(args, summary);
} catch (error) {
  // Error text can contain a private path or a fragment of the input.
  if (error?.code !== "ENOENT") {
    console.error("Check failed. Verify the input and installed versions.");
  } else if (args.at(-2) === "--saved" && error.path === args.at(-1) && !args.slice(0, -2).includes(error.path)) {
    console.error("Saved file not found. Check the path after --saved.");
  } else if (args[3] === "--latest" && error.path === args[4] && !args.slice(0, 3).includes(error.path)) {
    console.error("Latest copy not found. Check the path after --latest.");
  } else if (args[1] === "--expect" && (error.path === args[0] || error.path === args[2])) {
    const hint = error.path === args[0] ? "Original file not found. Check the path before --expect."
      : "Edited copy not found. Check the path after --expect.";
    console.error(hint, "Relative paths start in the current folder. Quote paths with spaces.");
    if (!summary) showComparisonPractice(args);
  } else {
    console.error("File not found.");
    if (isTaskAction(args[1]) && summary && interactive) {
      console.error(`Replace the path before ${args[1]} with your own quoted path. Use the current task line.`);
      console.error("For the website examples, run the checker with --help.");
    } else if (isTaskAction(args[1]) && !summary) {
      const example = args[1] === "--toggle" ? checklistExample
        : `node scripts/check-plan.mjs samples/MEETING.md ${args[1]} ${args[1] === "--check" ? 6 : 5}`;
      console.error("Replace the example path with your file, or try the included checklist.\n" + example);
    } else if (!summary) {
      console.error("Relative paths start in the current folder. Quote paths with spaces.");
      console.error("From the checker folder, try the included plan.\nnode scripts/check-plan.mjs samples/PLAN.md");
    }
  }
  process.exitCode = 2;
}

if (!summary && process.exitCode !== 0) console.error("For examples and help, run node scripts/check-plan.mjs --help");

if (!summary && interactive && process.exitCode < 2) {
  showNextStep(args, process.exitCode);
}
