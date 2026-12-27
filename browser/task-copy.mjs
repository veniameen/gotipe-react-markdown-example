import { defineExtension } from "@gotipe/core";
import { FullPreset } from "@gotipe/core/presets";
import { createHeadlessEditor } from "@gotipe/core/server";
import { markdownRawNodeSpec, parseMarkdown, serializeMarkdown } from "@gotipe/markdown";
import { listRows } from "../scripts/list-rows.mjs";

const maxBytes = 1024 * 1024;
const rawBlock = defineExtension({ name: "markdownRaw", nodes: [markdownRawNodeSpec] });
const rawMark = defineExtension({
  name: "mdRaw",
  marks: [{ name: "mdRaw", attrs: {}, rank: 90 }],
});

async function readBytes(file) {
  if (!(file instanceof Blob)) throw new TypeError("Choose a File or Blob.");
  if (file.size > maxBytes) throw new RangeError("Choose a file up to 1 MiB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length !== file.size) throw new Error("Incomplete file read.");
  return bytes;
}

// Walk parsed task lists, never search the file for a label. The CLI's row walker
// excludes mixed lists and keeps a parent's span separate from its children.
function taskIndex({ doc, snapshot }) {
  const ranges = new Map(snapshot.blocks.map((block) => [block.id, block]));
  const tasks = new Map();
  let previous = 0;
  let line = 1;
  for (const list of doc.blocks) {
    if (list.type !== "todoList") continue;
    const range = ranges.get(list.id);
    if (!range?.tree) continue;
    for (const { item, row } of listRows(list, range.tree)) {
      if (item.type !== "todoItem" || typeof item.attrs.checked !== "boolean") continue;
      const start = range.start + row.start;
      const source = snapshot.text.slice(start, range.start + row.end);
      const raw = item.children.length ? source.replace(/(?:\r\n?|\n)[ \t]*$/, "") : source;
      const marker = /^[-+*][ \t]+\[([ xX])\]/.exec(raw);
      if (!marker || /[\r\n]/.test(raw) || (marker[1] !== " ") !== item.attrs.checked) continue;
      line += snapshot.text.slice(previous, start).match(/\r\n?|\n/g)?.length ?? 0;
      previous = start;
      tasks.set(line, { id: item.id, checked: item.attrs.checked, offset: start + marker[0].length - 2 });
    }
  }
  return tasks;
}

function review(stage) {
  return { status: "review", stage };
}

async function edit(parsed, task, line, checked) {
  const { text } = parsed.snapshot;
  const expected = text.slice(0, task.offset) + (checked ? "x" : " ") + text.slice(task.offset + 1);
  const editor = await createHeadlessEditor({ extensions: [FullPreset, rawBlock, rawMark] });
  try {
    editor.setContent(parsed.doc);
    const opened = serializeMarkdown(editor.getJSON(), parsed.snapshot);
    if (opened.text !== text) return review("open");

    if (!editor.chain().setBlockAttrs(task.id, { checked }).run()) return review("edit");
    const saved = serializeMarkdown(editor.getJSON(), opened.snapshot);
    if (saved.text !== expected) return review("edit");

    const reopened = parseMarkdown(saved.text);
    if (taskIndex(reopened).get(line)?.checked !== checked) return review("reopen");
    editor.setContent(reopened.doc);
    const again = serializeMarkdown(editor.getJSON(), reopened.snapshot);
    if (again.text !== expected) return review("reopen");

    // Strict UTF-8 decoding kept the BOM. Equality above preserves every other byte.
    const bytes = new TextEncoder().encode(saved.text);
    return {
      status: "ready",
      copy: new Blob([bytes], { type: "text/markdown;charset=utf-8" }),
      async matches(file) {
        const candidate = await readBytes(file);
        return candidate.length === bytes.length && candidate.every((byte, i) => byte === bytes[i]);
      },
    };
  } finally {
    editor.destroy();
  }
}

// Each request is relative to the file the host opened. A successful edit
// produces a separate Blob. Only the host decides whether to persist it.
export async function openTaskPlan(file) {
  const bytes = await readBytes(file);
  if (bytes.includes(0)) throw new TypeError("Choose UTF-8 Markdown without NUL bytes.");
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  const parsed = parseMarkdown(text);
  const index = taskIndex(parsed);
  return Object.freeze({
    tasks: Object.freeze(Array.from(index, ([line, { checked }]) => Object.freeze({ line, checked }))),
    async setChecked(line, checked) {
      if (!Number.isSafeInteger(line) || line < 1 || typeof checked !== "boolean") {
        throw new TypeError("Use a positive line number and a boolean checked state.");
      }
      const task = index.get(line);
      if (!task) return { status: "missing" };
      if (task.checked === checked) return { status: "unchanged" };
      return edit(parsed, task, line, checked);
    },
  });
}
