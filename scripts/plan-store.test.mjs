import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { createHeadlessEditor } from "@gotipe/core/server";
import { FullPreset } from "@gotipe/core/presets";
import { parseMarkdown, serializeMarkdown } from "@gotipe/markdown";
import { openPlan } from "../src/openPlan.ts";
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

function diskStore(t) {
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
  return { connect, closeAll };
}

test("a second agent edit stops Save and the draft survives closing both connections", async (t) => {
  const { connect, closeAll } = diskStore(t);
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

// Let a second edit land after SQLite commits but before the host hears back.
function delayFirstWrite(store) {
  const started = Promise.withResolvers();
  const reply = Promise.withResolvers();
  const writes = [];
  async function write(base, text) {
    writes.push({ ...base, text });
    const result = store.save(base, text);
    if (writes.length === 1) {
      started.resolve();
      await reply.promise;
    }
    return result;
  }
  return { write, writes, started: started.promise, release: reply.resolve };
}

test("typing during a save keeps the latest edit and skips superseded writes", async (t) => {
  const store = memoryStore(t);
  const original = store.create("meeting", "\uFEFF" + sample("PLAN"));
  const edited = await confirmSchedule(original.text);
  assert.equal(edited, "\uFEFF" + sample("EDITED"));
  const delayed = delayFirstWrite(store);
  const session = openPlan(original, delayed.write);
  session.onSave(original.id, edited);
  const saving = session.flush();
  await delayed.started;
  const first = store.read(original.id);
  assert.equal(first.text, edited);
  session.onSave(original.id, edited.replace("Confirm", "Check"));
  const latest = edited.replace("Confirm", "Review");
  session.onSave(original.id, latest);
  assert.equal(session.flush(), saving);
  assert.equal(delayed.writes.length, 1);
  assert.equal(session.dirty, true);
  delayed.release();
  assert.equal(await saving, "clean");
  assert.equal(session.text, latest);
  assert.equal(session.dirty, false);
  assert.deepEqual(delayed.writes.map((row) => row.revision), [original.revision, first.revision]);
  assert.equal(await session.flush(), "clean");
  assert.equal(delayed.writes.length, 2);
  assert.deepEqual(Buffer.from(store.read(original.id).text), Buffer.from(latest));
});

test("an agent changes the plan before the reply arrives and both drafts survive reopening", async (t) => {
  const { connect, closeAll } = diskStore(t);
  const app = connect();
  const agent = connect();
  const original = app.create("meeting", "\uFEFF" + sample("PLAN"));
  const first = await confirmSchedule(original.text);
  const delayed = delayFirstWrite(app);
  const session = openPlan(original, delayed.write);
  session.onSave(original.id, first);
  const saving = session.flush();
  await delayed.started;
  const latest = first.replace("Confirm", "Review");
  session.onSave(original.id, latest);
  const visible = agent.read(original.id);
  assert.equal(visible.text, first);
  const external = first.replace("16:30", "17:00");
  assert.equal(agent.save(visible, external).status, "saved");
  delayed.release();
  assert.equal(await saving, "conflict");
  assert.equal(session.dirty, true);
  assert.equal(session.text, latest);
  assert.equal(await session.flush(), "conflict");
  assert.equal(delayed.writes.length, 2);
  app.create("recovery", session.text);
  closeAll();
  const reopened = connect();
  for (const [id, expected] of [["meeting", external], ["recovery", latest]]) {
    const text = reopened.read(id).text;
    assert.deepEqual(Buffer.from(text), Buffer.from(expected));
    const { doc, snapshot } = parseMarkdown(text);
    assert.equal(serializeMarkdown(doc, snapshot).text, text);
  }
});

test("undo during a save still needs a write, including a return to an empty file", async (t) => {
  const store = memoryStore(t);
  const original = store.create("empty", "");
  const delayed = delayFirstWrite(store);
  const session = openPlan(original, delayed.write);
  session.onSave("empty", "New 🗒️\r\n");
  const saving = session.flush();
  await delayed.started;
  session.onSave("empty", "");
  assert.equal(session.dirty, true);
  delayed.release();
  assert.equal(await saving, "clean");
  assert.equal(session.dirty, false);
  assert.equal(store.read("empty").text, "");
  assert.equal(delayed.writes.length, 2);
});

test("a lost reply blocks another write even if the text returns to the opening value", async (t) => {
  const store = memoryStore(t);
  const opened = store.create("one", "Old");
  let calls = 0;
  const unavailable = new Error("Reply lost");
  const session = openPlan(opened, async (base, text) => {
    calls++;
    store.save(base, text);
    throw unavailable;
  });
  assert.throws(() => session.onSave("two", "Wrong file"), /file/i);
  session.onSave("one", "New");
  await assert.rejects(session.flush(), unavailable);
  session.onSave("one", opened.text);
  assert.equal(session.text, "Old");
  assert.equal(session.dirty, true);
  await assert.rejects(session.flush(), unavailable);
  assert.equal(store.read("one").text, "New");
  assert.equal(calls, 1);
});

test("a mismatched receipt cannot clear a draft or advance its revision", async () => {
  const opened = { id: "one", text: "Old", revision: "base" };
  for (const mismatch of [
    { id: "other" }, { text: "Changed" }, { revision: "base" }, { revision: "" },
    { revision: 1 }, { revision: "bad\0token" }, { revision: "\ud800" },
  ]) {
    const session = openPlan(opened, async (base, text) => ({
      status: "saved", file: { ...base, revision: "next", text, ...mismatch },
    }));
    session.onSave("one", "Local edit");
    await assert.rejects(session.flush(), /receipt/i);
    assert.equal(session.text, "Local edit");
    assert.equal(session.dirty, true);
  }
});

test("check dirty again before closing, even after a clean result", async () => {
  const started = Promise.withResolvers();
  const reply = Promise.withResolvers();
  const session = openPlan({ id: "one", text: "Old", revision: "r1" }, () => {
    started.resolve();
    return reply.promise;
  });
  session.onSave("one", "New");
  const saving = session.flush();
  await started.promise;
  const lateEdit = reply.promise.then(() => session.onSave("one", "Newest"));
  reply.resolve({ status: "saved", file: { id: "one", text: "New", revision: "r2" } });
  assert.equal(await saving, "clean");
  assert.equal(session.dirty, true);
  assert.equal(session.text, "Newest");
  await lateEdit;
});

test("reverting before the write starts does not create a revision", async () => {
  const session = openPlan({ id: "one", text: "Old", revision: "r1" }, assert.fail);
  session.onSave("one", "New");
  const saving = session.flush();
  session.onSave("one", "Old");
  assert.equal(await saving, "clean");
  assert.equal(session.dirty, false);
});

test("rejects an invalid file ID or starting revision before calling the writer", () => {
  for (const item of ["", "bad\0key", "\ud800", 42]) {
    const opened = { id: "one", text: "Draft", revision: "r1" };
    assert.throws(() => openPlan({ ...opened, id: item }, assert.fail), TypeError);
    assert.throws(() => openPlan({ ...opened, revision: item }, assert.fail), TypeError);
  }
});

test("a well-formed file ID and revision can contain a surrogate pair", async () => {
  const session = openPlan({ id: "План 🗒️", text: "Old", revision: "🍏" }, async (base, text) => ({
    status: "saved", file: { ...base, revision: "🍎", text },
  }));
  session.onSave("План 🗒️", "New");
  assert.equal(await session.flush(), "clean");
  assert.equal(session.dirty, false);
});
