import assert from "node:assert/strict";
import { createEditor } from "@gotipe/core";
import { DefaultPreset } from "@gotipe/core/presets";
import { parseMarkdown, serializeMarkdown } from "@gotipe/markdown";

const source = "\uFEFF---\r\nowner: Jo\r\n---\r\n\r\n🚀 16:30 UTC\r\n\r\nРелиз __Cafe\u0301__\r\n";
const { doc, snapshot } = parseMarkdown(source);
const blockId = doc.blocks[0].id;
const prefix = "🚀";
const original = Buffer.from(source);
const expected = Buffer.from(source.replace("16:30", "17:00"));

async function check(engine) {
  const editor = await createEditor({ engine, content: structuredClone(doc), extensions: [DefaultPreset] });
  try {
    assert.equal(editor.engine, engine);
    const bytes = () => Buffer.from(serializeMarkdown(editor.getJSON(), snapshot).text);
    const line = () => bytes().toString().split("\r\n")[4];
    // Delete the known range " 16:30", then insert " 17:00" after the rocket.
    // Only the second step's offset varies. Both steps are one transaction.
    const replace = (offset) => editor.dispatch({ steps: [
      { type: "deleteText", blockId, from: 2, to: 8 },
      { type: "insertText", blockId, offset, text: " 17:00", marks: [] },
    ] });

    const before = editor.getJSON();
    assert.deepEqual(bytes(), original);
    assert.throws(() => replace([...prefix].length), { code: "TRANSFORM_ERROR" });
    assert.deepEqual(editor.getJSON(), before);
    assert.deepEqual(bytes(), original);
    assert.equal(editor.undo(), false);
    console.log(engine, "1 scalar -> TRANSFORM_ERROR, no undo step |", line());

    assert.equal(replace(Buffer.byteLength(prefix)), true);
    assert.deepEqual(bytes(), Buffer.from(source.replace("🚀 16:30 UTC", "🚀 U 17:00TC")));
    console.log(engine, "4 UTF-8 bytes -> accepted at the wrong position |", line());
    assert.equal(editor.undo(), true);
    assert.deepEqual(bytes(), original);

    assert.equal(replace(prefix.length), true);
    const edited = bytes();
    assert.deepEqual(edited, expected);
    console.log(engine, "2 UTF-16 units -> intended position |", line());
    assert.equal(editor.undo(), true);
    assert.deepEqual(bytes(), original);
    assert.equal(editor.getViewState().toolbar.canUndo, false);
    assert.equal(editor.redo(), true);
    assert.deepEqual(bytes(), edited);
    console.log(engine, "undo and redo match all", edited.length, "UTF-8 bytes");
    return edited;
  } finally {
    editor.destroy();
  }
}

assert.deepEqual(await check("js"), await check("wasm"));
