import { parseMarkdown } from "@gotipe/markdown";
import { listRows } from "./list-rows.mjs";

// Restrict list edits to the same leaf rows as plain wording checks. In a
// nested checklist only the checkbox is eligible, even if its label is bold.
function editableBlock(block, range, offset, source) {
  if (block.type === "paragraph" || block.type === "heading") return block;
  if (!["bulletList", "orderedList", "todoList"].includes(block.type)) return;
  for (const { item, row, checkboxOnly } of listRows(block, range.tree, offset)) {
    const raw = source.slice(range.start + row.start, range.start + row.end);
    if (!checkboxOnly && !/[\r\n]/.test(raw)) return item;
  }
}

// Require one whole visible word inside one literal source segment. Markdown
// delimiters alone can separate two parts of the same visible word.
function emphasisAt({ doc, snapshot }, start, word) {
  const end = start + word.length;
  const i = snapshot.blocks.findIndex((r) => r.start <= start && end <= r.end);
  if (i < 0 || snapshot.text.slice(start, end) !== word) return;
  const range = snapshot.blocks[i];
  const block = editableBlock(doc.blocks[i], range, start - range.start, snapshot.text);
  if (!block) return;
  const part = range.segments.find((p) => p.exact && p.blockId === block.id &&
    range.start + p.mdFrom <= start && end <= range.start + p.mdTo);
  if (!part || part.mdTo - part.mdFrom !== part.textTo - part.textFrom) return;
  const from = part.textFrom + start - range.start - part.mdFrom;
  const to = from + word.length;
  const visible = block.content.map((run) => run.text).join("");
  if (visible.slice(from, to) !== word ||
      /[\p{L}\p{M}\p{N}]$/u.test(visible.slice(0, from)) ||
      /^[\p{L}\p{M}\p{N}]/u.test(visible.slice(to))) return;
  let base = 0;
  for (const run of block.content) {
    const limit = base + run.text.length;
    if (from >= base && to <= limit && run.marks?.length &&
        run.marks.every((m) => m.type === "bold" || m.type === "italic")) {
      return { blockId: block.id, start, from, to, marks: run.marks, i };
    }
    base = limit;
  }
}

// The instruction has already matched the full original and draft. Keep
// --expect and --one-word on their plain-text path.
export function emphasisEdit(parsed, desired, plan, line) {
  const before = emphasisAt(parsed, plan.offset, plan.before);
  if (!before) return;
  const after = emphasisAt(desired, plan.offset, plan.after);
  if (!after || before.from !== after.from || before.i !== after.i ||
      JSON.stringify(before.marks) !== JSON.stringify(after.marks)) return;
  return { target: { ...before, line }, text: plan.after, oneWord: true };
}

export function replaceEmphasis(editor, { blockId, from, to, marks }, text) {
  return editor.dispatch({ steps: [
    { type: "deleteText", blockId, from, to },
    { type: "insertText", blockId, offset: from, text, marks },
  ] });
}

// The serializer can spell __word__ as **word**. As in the React file
// example, prefer a literal patch only if it represents the full replay.
// Do not use the expected file or --saved as the result of the transaction.
export function emphasisCopy(previous, { target, text }, serialized) {
  const { start, from, to, i } = target;
  const source = previous.text;
  const candidate = source.slice(0, start) + text + source.slice(start + to - from);
  if (candidate === serialized) return serialized;
  const replay = parseMarkdown(serialized, { previous });
  const a = previous.blocks[i];
  const b = replay.snapshot.blocks[i];
  if (!b || previous.blocks.length !== replay.snapshot.blocks.length ||
      source.slice(0, a.start) !== serialized.slice(0, b.start) ||
      source.slice(a.end) !== serialized.slice(b.end)) return serialized;
  const literal = parseMarkdown(candidate, { previous });
  if (literal.snapshot.frontMatter !== replay.snapshot.frontMatter ||
      JSON.stringify(literal.doc) !== JSON.stringify(replay.doc)) return serialized;
  return candidate;
}
