"use client";

/*!
MIT License

Copyright (c) 2025 GoTipe Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

import { defineExtension } from "@gotipe/core";
import { FullPreset } from "@gotipe/core/presets";
import type { Block, Doc, MarkdownSnapshot, SnapshotBlock, SnapshotNode } from "@gotipe/markdown";
import {
  fingerprint,
  markdownRawNodeSpec,
  parseMarkdown,
  serializeMarkdown,
} from "@gotipe/markdown";
import { Editor, useEditorStatus } from "@gotipe/react";
import { useLayoutEffect, useRef, useState } from "react";

const rawBlock = defineExtension({ name: "markdownRaw", nodes: [markdownRawNodeSpec] });
const rawMark = defineExtension({
  name: "mdRaw",
  marks: [{ name: "mdRaw", attrs: {}, rank: 90 }],
});

type Draft = { doc: Doc; snapshot: MarkdownSnapshot };
type Edit = { from: number; to: number; value: string };

function sameIds(block: Block, tree: SnapshotNode): boolean {
  return (
    block.id === tree.id &&
    block.type === tree.type &&
    block.children.length === tree.children.length &&
    tree.children.every((child, i) => {
      const current = block.children[i];
      return current !== undefined && sameIds(current, child);
    })
  );
}

// A fingerprint includes marks and attributes but omits IDs, including those of nested tasks.
function matches(doc: Doc, snapshot: MarkdownSnapshot): boolean {
  return (
    doc.blocks.length === snapshot.blocks.length &&
    snapshot.blocks.every((source, i) => {
      const block = doc.blocks[i];
      return (
        block !== undefined &&
        sameIds(block, source.tree) &&
        fingerprint(block) === source.fingerprint
      );
    })
  );
}

// Use the parser's exact UTF-16 ranges. The same word can appear in the link target or another task.
function wordEdit(before: Block, after: Block, source: SnapshotBlock): Edit | undefined {
  if (!Array.isArray(before.content) || !Array.isArray(after.content)) return;
  const old = before.content.map((span) => span.text).join("");
  const text = after.content.map((span) => span.text).join("");
  if (old === text) return;
  let from = 0;
  let end = old.length;
  let nextEnd = text.length;
  while (from < end && old[from] === text[from]) from++;
  while (end > from && nextEnd > from && old[end - 1] === text[nextEnd - 1]) {
    end--;
    nextEnd--;
  }
  const value = text.slice(from, nextEnd);
  if (/[\r\n]/.test(value)) return;
  for (const range of source.segments) {
    if (!range.exact || range.blockId !== before.id || from < range.textFrom || end > range.textTo)
      continue;
    const start = source.start + range.mdFrom + from - range.textFrom;
    return { from: start, to: start + end - from, value };
  }
}

function findEdit(
  before: Block,
  after: Block,
  tree: SnapshotNode,
  source: SnapshotBlock,
  text: string,
  capitals: Set<string>,
): Edit | undefined {
  if (before.id !== after.id || before.id !== tree.id || before.type !== after.type) return;
  if (tree.type === "todoItem" && before.attrs.checked !== after.attrs.checked) {
    const marker = /[-+*][ \t]+\[([ xX])\](?=[ \t\r\n]|$)/y;
    marker.lastIndex = source.start + tree.start;
    const match = marker.exec(text);
    if (!match || marker.lastIndex > source.start + tree.end) return;
    if (match[1] === "X") capitals.add(tree.id);
    const from = marker.lastIndex - 2;
    const tick = capitals.has(tree.id) ? "X" : "x";
    return { from, to: from + 1, value: after.attrs.checked ? tick : " " };
  }
  const word = wordEdit(before, after, source);
  if (word) return word;
  for (const [i, child] of tree.children.entries()) {
    const old = before.children[i];
    const current = after.children[i];
    if (!old || !current) return;
    const edit = findEdit(old, current, child, source, text, capitals);
    if (edit) return edit;
  }
}

function saveDraft(doc: Doc, previous: Draft, opening: MarkdownSnapshot, capitals: Set<string>) {
  if (matches(doc, opening)) return opening;
  const { snapshot } = previous;
  const saved = serializeMarkdown(doc, snapshot).snapshot;
  // Undo the synthetic first paragraph of an empty or YAML-only file.
  if (!opening.blocks.length && !saved.blocks.length) return opening;
  if (doc.blocks.length !== snapshot.blocks.length) return saved;
  for (const [i, source] of snapshot.blocks.entries()) {
    const before = previous.doc.blocks[i];
    const after = doc.blocks[i];
    if (!before || !after) break;
    if (source.fingerprint === fingerprint(after)) continue;
    const edit = findEdit(before, after, source.tree, source, snapshot.text, capitals);
    if (!edit) break;
    const text = snapshot.text.slice(0, edit.from) + edit.value + snapshot.text.slice(edit.to);
    if (text === saved.text) break;
    // Reject partial edits, accidental Markdown syntax and changes to other blocks.
    const candidate = parseMarkdown(text, { previous: snapshot }).snapshot;
    return matches(doc, candidate) ? candidate : saved;
  }
  return saved;
}

type FileProps = {
  fileId: string;
  source: string;
  onSave: (fileId: string, text: string) => void;
};

export function MarkdownFile(props: FileProps) {
  return <OpenFile key={props.fileId} {...props} />;
}

function OpenFile({ fileId, source, onSave }: FileProps) {
  const [parsed] = useState(() => parseMarkdown(source));
  const previous = useRef<Draft>(parsed);
  const capitals = useRef(new Set<string>());
  const { editor, error } = useEditorStatus({
    engine: "js",
    extensions: [FullPreset, rawBlock, rawMark],
    // With no body blocks, let the editor create its first editable paragraph.
    ...(parsed.doc.blocks.length ? { content: parsed.doc } : {}),
  });

  useLayoutEffect(() => {
    if (!editor) return;
    return editor.on("update", () => {
      const doc = editor.getJSON();
      const snapshot = saveDraft(doc, previous.current, parsed.snapshot, capitals.current);
      previous.current = { doc, snapshot };
      onSave(fileId, snapshot.text);
    });
  }, [editor, fileId, onSave, parsed]);

  if (error) return <p role="alert">{error.message}</p>;
  return <Editor editor={editor} ariaLabel="Markdown file" />;
}
