import assert from "node:assert/strict";
import { test } from "node:test";
import { openDrafts } from "../src/tabDrafts.ts";

const initial = Object.freeze({ "a.md": "__One__\r\n", "b.md": "__Two__\n" });

function createStore() {
  const values = new Map([["a.md", "unrelated"]]);
  return {
    values,
    getItem: (id) => values.get(id) ?? null,
    setItem: (id, value) => values.set(id, value),
  };
}

test("ordinary mode has no writer and leaves unrelated storage alone", () => {
  const storage = createStore();
  assert.deepEqual(openDrafts(initial), { mode: "memory", files: initial });
  const first = openDrafts(initial, () => storage);
  assert.deepEqual(first.files, initial);
  assert.equal(first.mode, "tab");
  assert.equal(storage.values.size, 1);
  assert.equal(first.write("a.md", "A1"), true);
  assert.equal(storage.getItem("a.md"), "unrelated");
  assert.deepEqual(openDrafts(initial).files, initial);
});

test("reopening restores the last string per ID, including empty files", () => {
  const storage = createStore();
  const { write } = openDrafts(initial, () => storage);
  const a = "---\r\ntitle: Альфа\r\n---\r\n\r\n__Keep__ 🛶 e\u0301\r\n";
  assert.equal(write("a.md", "intermediate"), true);
  assert.equal(write("b.md", ""), true);
  assert.equal(write("a.md", a), true);
  const next = openDrafts({ ...initial, "c.md": "new" }, () => storage);
  assert.deepEqual(next.files, { "a.md": a, "b.md": "", "c.md": "new" });
  assert.deepEqual(openDrafts(initial, createStore).files, initial);
});

test("a denied storage getter or failed read disables writes", () => {
  const denied = () => { throw new DOMException("Denied", "SecurityError"); };
  for (const get of [denied, () => ({ getItem: denied, setItem: assert.fail })]) {
    assert.deepEqual(openDrafts(initial, get), { files: initial, mode: "unavailable" });
  }
});

test("quota failure preserves the prior version and a later write can succeed", () => {
  const storage = createStore();
  const { write } = openDrafts(initial, () => storage);
  write("a.md", "earlier");
  const save = storage.setItem;
  storage.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  assert.equal(write("a.md", "unsaved"), false);
  assert.equal(openDrafts(initial, () => storage).files["a.md"], "earlier");
  storage.setItem = save;
  assert.equal(write("a.md", "next"), true);
  assert.equal(openDrafts(initial, () => storage).files["a.md"], "next");
});

test("programming errors still surface", () => {
  assert.throws(() => openDrafts(initial, () => { throw new TypeError(); }), TypeError);
  const storage = createStore();
  storage.setItem = () => { throw new TypeError(); };
  assert.throws(() => openDrafts(initial, () => storage).write("a.md", "x"), TypeError);
});
