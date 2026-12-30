import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createEditor } from "@gotipe/core";
import { DefaultPreset } from "@gotipe/core/presets";

let loads = 0;
const block = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@gotipe/wasm") {
      loads++;
      throw new Error("Missing optional peer simulated by this isolated check");
    }
    return next(specifier, context);
  },
});
try {
  const js = await createEditor({engine:"js", extensions:[DefaultPreset]});
  assert.equal(js.engine, "js");
  js.destroy();
  assert.equal(loads, 0);
  await assert.rejects(createEditor({engine:"wasm", extensions:[DefaultPreset]}),
    {code:"WASM_INIT_FAILED"});
  assert.equal(loads, 1);
  console.log("Blocked optional peer: JS starts, explicit WASM fails with WASM_INIT_FAILED.");
} finally {
  block.deregister();
}
