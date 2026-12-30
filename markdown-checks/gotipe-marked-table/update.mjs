import assert from "node:assert/strict";
import { createHeadlessEditor } from "@gotipe/core/server";
import { parseMarkdown, serializeMarkdown } from "@gotipe/markdown";

// The author puts this exact comment immediately above the outlet table.
const marker = "<!-- table:outlet -->";
const oldRow = "| Pump | 4 |";
const newRow = "| Pump | 6 |";

function plain(cell) {
  const spans = cell.content;
  assert.ok(Array.isArray(spans) && spans.length === 1 && !spans[0].marks.length, "Expected plain cells");
  return spans[0].text;
}

async function propose(reviewed) {
  const { doc, snapshot } = parseMarkdown(reviewed);
  const markers = doc.blocks.filter(b => b.type === "markdownRaw" && b.attrs.kind === "html" && b.content === marker);
  assert.ok(markers.length, "missing marker");
  assert.ok(markers.length === 1 && reviewed.split(marker).length === 2, "duplicate marker");
  const table = doc.blocks[doc.blocks.indexOf(markers[0]) + 1];
  assert.equal(table?.type, "table", "intervening text or missing table");
  const [header, ...rows] = table.children;
  assert.ok(table.children.every(row => row.children.length === 2), "Expected two columns");
  const [device, limit] = header.children.map(plain);
  assert.ok(device === "Device" && ["Retries", "Retry limit"].includes(limit), "unrecognized column");
  const pumps = rows.filter(row => plain(row.children[0]) === "Pump");
  assert.equal(pumps.length, 1, "missing or duplicate Pump row");
  const cell = pumps[0].children[1];
  assert.equal(plain(cell), "4", "different old value");

  // Forecast the exact source change independently of the editor transaction.
  const span = snapshot.blocks.find(block => block.id === table.id);
  const raw = reviewed.slice(span.start, span.end);
  assert.equal(raw.split(/\r?\n/).filter(line => line === oldRow).length, 1, "Unexpected Pump layout");
  const expected = reviewed.slice(0, span.start) + raw.replace(/^\| Pump \| 4 \|$/m, newRow)
    + reviewed.slice(span.end);

  const editor = await createHeadlessEditor({ extensions: [], engine: "js", content: doc });
  try {
    const blockId = cell.id;
    assert.equal(editor.dispatch({ steps: [
      { type: "deleteText", blockId, from: 0, to: 1 },
      { type: "insertText", blockId, offset: 0, text: "6", marks: [] },
    ] }), true);
    const output = serializeMarkdown(editor.getJSON(), snapshot).text;
    assert.ok(Buffer.from(output).equals(Buffer.from(expected)), "extra bytes outside the requested change");
    return current => {
      if (current !== reviewed) throw new Error("Source changed since review");
      return output;
    };
  } finally {
    editor.destroy();
  }
}

function section(title, key, label = "Retries", pump = oldRow) {
  return ["## " + title, "", "<!-- table:" + key + " -->", "",
    "| Device | " + label + " |", "| --- | --- |", pump, "| Fan | 2 |", "", ""].join("\r\n");
}

const intro = "\uFEFF# Zürich 🧪\r\n\r\n";
const inlet = section("Inlet", "inlet");
const original = intro + inlet + section("Outlet", "outlet");
const bypass = section("Bypass", "bypass");
const outlet = pump => section("Return line", "outlet", "Retry limit", pump);
const revised = intro + bypass + inlet + outlet(oldRow);
const apply = await propose(original);
assert.throws(() => apply(revised), /Source changed/);
console.log("STOP  The file changed after review. Discard the old proposal.");

// Simulate reviewing the new revision. The author accepts the new column name.
const applyFresh = await propose(revised);
assert.throws(() => applyFresh(revised + "\r\n"), /Source changed/);
const updated = applyFresh(revised);
assert.equal(updated, intro + bypass + inlet + outlet(newRow));
const reopened = parseMarkdown(updated);
assert.equal(serializeMarkdown(reopened.doc, reopened.snapshot).text, updated);
const [before, after] = [revised, updated].map(text => Buffer.from(text));
assert.equal(before.length, after.length);
assert.equal(before.filter((byte, i) => byte !== after[i]).length, 1);
console.log("PASS  Outlet moved from table 2 to 3. One byte changed at offset", before.findIndex((b, i) => b !== after[i]));
console.log("- " + oldRow + "\n+ " + newRow);

const middle = intro + bypass + outlet(oldRow) + inlet;
assert.equal((await propose(middle))(middle), intro + bypass + outlet(newRow) + inlet);
console.log("PASS  The same edit works with the outlet in the middle.");

for (const [invalid, reason] of [
  [revised.replace(marker, ""), "missing marker"],
  [revised + section("Copy", "outlet"), "duplicate marker"],
  [revised.replace(marker, marker + "\r\n\r\nUnrelated note"), "intervening text"],
  [revised.replace("Retry limit", "Seconds"), "unrecognized column"],
  [revised.replaceAll("| Fan | 2 |", oldRow), "duplicate Pump row"],
  [revised.replaceAll(oldRow, "| Pump | 9 |"), "different old value"],
  [revised.replaceAll("| --- | --- |", "|---|---|"), "extra bytes outside the requested change"],
]) {
  await assert.rejects(propose(invalid), { name: "AssertionError", message: new RegExp(reason) });
  console.log("STOP ", reason);
}
