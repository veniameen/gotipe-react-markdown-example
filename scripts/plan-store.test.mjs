import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { createHeadlessEditor } from "@gotipe/core/server";
import { FullPreset } from "@gotipe/core/presets";
import { parseMarkdown, serializeMarkdown } from "@gotipe/markdown";
import { planStore } from "./plan-store.mjs";

const sample = (name) => readFileSync(new URL("../samples/" + name + ".md", import.meta.url), "utf8");

// The meeting has one plain paragraph. Make the same edit as in EDITED.md.
async function confirmSchedule(text) {
  const { doc, snapshot } = parseMarkdown(text);
  const editor = await createHeadlessEditor({ extensions: [FullPreset] });
  try {
    editor.setContent(doc);
    const paragraph = doc.blocks.find((block) => block.type === "paragraph");
    assert.equal(paragraph.content[0].text, "Update the schedule.");
    const word = { type: "text", blockId: paragraph.id, from: 0, to: "Update".length };
    assert.ok(editor.chain().setSelection(word).insertText("Confirm").run());
    return serializeMarkdown(editor.getJSON(), snapshot).text;
  } finally {
    editor.destroy();
  }
}

test("a second agent edit stops Save and the draft survives closing both connections", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gotipe-save-"));
  const file = join(dir, "notes.sqlite");
  const connections = new Set();
  function connect() {
    const db = new DatabaseSync(file);
    connections.add(db);
    return planStore(db);
  }
  function closeAll() {
    for (const db of connections) db.close();
    connections.clear();
  }
  t.after(() => {
    closeAll();
    rmSync(dir, { recursive: true, force: true });
  });

  const app = connect();
  const agent = connect();
  const opened = app.create("meeting", sample("PLAN"));
  const draft = await confirmSchedule(opened.text);
  assert.equal(draft, sample("EDITED"));
  const atFive = sample("LATEST");
  assert.equal(agent.save(agent.read("meeting"), atFive).status, "saved");
  assert.equal(app.save(opened, draft).status, "conflict");
  // The host chooses to keep this draft separately, before the tab closes.
  app.create("my-draft", draft);
  closeAll();

  const reopened = connect();
  const reviewed = reopened.read("meeting");
  assert.equal(reviewed.text, atFive);
  assert.equal(reopened.read("my-draft").text, draft);
  const proposal = await confirmSchedule(reviewed.text);
  assert.equal(proposal, atFive.replace("Update", "Confirm"));

  // The writer moves the meeting again between review and the actual write.
  const other = connect();
  const atSix = atFive.replace("17:00", "18:00");
  assert.equal(other.save(other.read("meeting"), atSix).status, "saved");
  assert.equal(reopened.save(reviewed, proposal).status, "conflict");
  const finalReview = reopened.read("meeting");
  assert.equal(finalReview.text, atSix);
  assert.equal(reopened.read("my-draft").text, draft);

  // The author has now chosen to confirm 18:00. No automatic retries.
  const accepted = await confirmSchedule(finalReview.text);
  const result = reopened.save(finalReview, accepted);
  assert.equal(result.status, "saved");
  closeAll();
  const latest = connect().read("meeting");
  assert.deepEqual(latest, result.file);
  assert.equal(latest.text, atSix.replace("Update", "Confirm"));
  const parsed = parseMarkdown(latest.text);
  assert.equal(serializeMarkdown(parsed.doc, parsed.snapshot).text, latest.text);
});

function memoryStore(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  return planStore(db);
}

test("a previous revision stays stale even when the text returns to its original value", (t) => {
  const store = memoryStore(t);
  const base = store.create("one", "Original");
  const newer = store.save(base, "Edited").file;
  const restored = store.save(newer, base.text).file;
  assert.notEqual(restored.revision, base.revision);
  assert.equal(store.save(base, "Overwrite").status, "conflict");
  assert.deepEqual(store.read("one"), restored);
});

test("a save cannot target a missing file or transfer a revision to a different file", (t) => {
  const store = memoryStore(t);
  const a = store.create("a", "One");
  const b = store.create("b", "Two");
  assert.throws(() => store.create("b", "Duplicate"));
  for (const id of ["b", "missing"]) {
    assert.equal(store.save({ ...a, id }, "Wrong").status, "conflict");
  }
  assert.equal(store.read("missing"), null);
  assert.deepEqual(store.read("a"), a);
  assert.deepEqual(store.read("b"), b);
});

test("blank drafts, a BOM, CRLF, emoji, combining marks and embedded zeros survive", (t) => {
  const store = memoryStore(t);
  const text = "\uFEFF---\r\nid: 0042\r\n---\r\n\r\nПлан 🗒️ e\u0301\0end";
  const original = store.create("a'b", text);
  assert.equal(store.read(original.id).text, text);
  const blank = store.save(original, "").file;
  assert.equal(store.read(original.id).text, "");
  store.save(blank, text);
  assert.equal(store.read(original.id).text, text);
});

test("malformed text and database errors never count as a conflict or a save", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const store = planStore(db);
  const file = store.create("plan", "Intact");
  assert.throws(() => store.save(file, "\ud800"), TypeError);
  assert.throws(() => store.create("a\0b", "New"), TypeError);
  assert.deepEqual(store.read("plan"), file);
  db.exec("PRAGMA query_only = ON");
  assert.throws(() => store.save(file, "Not written"), /readonly/i);
  assert.deepEqual(store.read("plan"), file);
});
