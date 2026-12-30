import assert from "node:assert/strict";
import { createEditorWithLoader } from "@gotipe/core";
import { DefaultPreset } from "@gotipe/core/presets";
import initialize, { WasmEditor } from "@gotipe/wasm";

await initialize();
let calls = 0;
class ObservedEditor extends WasmEditor {
  apply(transaction) {
    calls++;
    return super.apply(transaction);
  }
}

for (const offset of [1, 4, 2]) {
  const editor = await createEditorWithLoader(
    { engine: "wasm", content: "🚀 16:30 UTC", extensions: [DefaultPreset] },
    async () => ({ WasmEditor: ObservedEditor }),
  );
  try {
    assert.equal(editor.engine, "wasm");
    const blockId = editor.getJSON().blocks[0].id;
    const dispatch = () => editor.dispatch({ steps: [
      { type: "deleteText", blockId, from: 2, to: 8 },
      { type: "insertText", blockId, offset, text: " 17:00", marks: [] },
    ] });
    const before = calls;
    if (offset === 1) assert.throws(dispatch, { code: "TRANSFORM_ERROR" });
    else assert.equal(dispatch(), true);
    assert.equal(calls - before, offset === 1 ? 0 : 1);
    console.log("offset", offset, "WasmEditor.apply calls", calls - before, "|", editor.getText());
  } finally {
    editor.destroy();
  }
}
