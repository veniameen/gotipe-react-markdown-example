import assert from "node:assert/strict";
import { test } from "node:test";
import { applyAnchoredEdits } from "@gotipe/suggestions";
import { parseMarkdown, serializeMarkdown } from "@gotipe/markdown";
import { short, reviewed, initial, current, changed, expected } from "./cases.mjs";

test("the first proposal is valid only for the initial task in this demonstration", () => {
  assert.deepEqual(applyAnchoredEdits(initial, [short]), { ok: true, text: initial.replace("queued", "ready") });
  assert.deepEqual(applyAnchoredEdits(current, [short]), { ok: false, reason: "ambiguous", index: 0 });
  const result = applyAnchoredEdits(changed, [short]);
  assert.equal(result.ok, true);
  assert.match(result.text, /Web review\n\nStatus: ready\.\n\n## Mobile review\n\nStatus: blocked\./);
});

for (const eol of ["\n", "\r\n"]) {
  test("the reviewed proposal preserves the other section and " + JSON.stringify(eol), () => {
    const file = s => s.replaceAll("\n", eol);
    const result = applyAnchoredEdits(file(current), [reviewed]);
    assert.deepEqual(result, { ok: true, text: file(expected) });
    const parsed = parseMarkdown(result.text);
    assert.deepEqual(Buffer.from(serializeMarkdown(parsed.doc, parsed.snapshot).text), Buffer.from(file(expected)));
    assert.deepEqual(applyAnchoredEdits(file(changed), [reviewed]), { ok: false, reason: "missing", index: 0 });
    const repeated = current + "\n## Mobile review\n\nStatus: queued.\n";
    assert.deepEqual(applyAnchoredEdits(file(repeated), [reviewed]), { ok: false, reason: "ambiguous", index: 0 });
  });
}
