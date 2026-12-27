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

const plan = (text) => ({ "plan.md": text });
const view = (store, text) => openDrafts(plan(text), () => store);
const earlier = "plan.md (recovered 1)";

test("a changed plan opens first without hiding a pending edit, even an empty draft", () => {
  const base = "\uFEFF---\r\nid: 0042\r\n---\r\n\r\nConfirm at 16:30.\r\n";
  const updated = base.replace("16:30", "17:00");
  for (const draft of ["", base.replace("Confirm", "Проверить 📝 e\u0301")]) {
    const store = createStore();
    assert.equal(view(store, base).write("plan.md", draft), true);
    const before = new Map(store.values);
    for (let i = 0; i < 2; i++) {
      const session = view(store, updated);
      assert.deepEqual(session.files, { "plan.md": updated, [earlier]: draft });
      assert.deepEqual(store.values, before);
    }
    const next = view(store, updated);
    assert.equal(next.write(earlier, draft + "1"), true);
    assert.equal(next.write("plan.md", updated + "2"), true);
    assert.deepEqual(view(store, updated).files, { "plan.md": updated + "2", [earlier]: draft + "1" });
  }
});

test("matching edits and undo do not create extra copies when the source changes", () => {
  for (const text of ["old", "new"]) {
    const store = createStore();
    const session = view(store, "old");
    session.write("plan.md", "intermediate");
    session.write("plan.md", text);
    assert.deepEqual(view(store, "new").files, plan("new"));
  }
});

test("an edit to just the source line endings still separates the two versions", () => {
  const store = createStore();
  view(store, "same\r\n").write("plan.md", "edited\r\n");
  assert.deepEqual(view(store, "same\n").files, { "plan.md": "same\n", [earlier]: "edited\r\n" });
});

test("v1 is raw Markdown without a known base, including empty and JSON-shaped text", () => {
  for (const old of ["", '{"source":"x","draft":"y","recovered":[]}']) {
    const store = createStore();
    const key = "gotipe:react-markdown-example:v1:plan.md";
    store.setItem(key, old);
    const before = new Map(store.values);
    const saved = view(store, "current");
    assert.deepEqual(saved.files, { "plan.md": "current", [earlier]: old });
    assert.deepEqual(store.values, before);
    saved.write("plan.md", "edit");
    assert.deepEqual(view(store, "current").files, { "plan.md": "edit", [earlier]: old });
    assert.equal(store.getItem(key), old);
  }
});

test("repeated source updates retain earlier edits and never alias a real filename", () => {
  const store = createStore();
  const load = (text) => openDrafts({ "plan.md": text, [earlier]: "other file" }, () => store);
  const second = "plan.md (recovered 2)";
  const third = "plan.md (recovered 3)";
  load("one").write("plan.md", "first draft");
  const next = load("two");
  assert.deepEqual(next.files, { "plan.md": "two", [earlier]: "other file", [second]: "first draft" });
  next.write("plan.md", "second draft");
  next.write(earlier, "separate");
  const reopened = load("three");
  assert.deepEqual(reopened.files, {
    "plan.md": "three", [earlier]: "separate", [second]: "first draft", [third]: "second draft",
  });
  assert.equal(reopened.write("unknown", "wrong file"), false);
});

test("a failed write or a stale writer cannot replace a saved recovery copy", () => {
  const store = createStore();
  view(store, "a").write("plan.md", "old draft");
  const active = view(store, "b");
  const stale = view(store, "b");
  const set = store.setItem;
  store.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  assert.equal(active.write(earlier, "unsafe"), false);
  store.setItem = set;
  assert.equal(active.write("plan.md", "latest draft"), true);
  assert.equal(stale.write(earlier, "stale"), false);
  assert.deepEqual(view(store, "b").files, { "plan.md": "latest draft", [earlier]: "old draft" });
});

test("broken v2 data never becomes Markdown or permits overwriting storage", () => {
  for (const bad of ["{", "null", "[]", '{"source":"x","draft":"y","recovered":[0]}']) {
    const store = createStore();
    store.setItem("gotipe:react-markdown-example:v2:plan.md", bad);
    const before = new Map(store.values);
    assert.deepEqual(view(store, "current"), { mode: "unavailable", files: plan("current") });
    assert.deepEqual(store.values, before);
  }
});

test("a previous tab version can change during migration without losing its newer text", () => {
  const store = createStore();
  const key = "gotipe:react-markdown-example:v1:plan.md";
  store.setItem(key, "old");
  const session = view(store, "current");
  store.setItem(key, "newer");
  assert.equal(session.write("plan.md", "replacement"), false);
  assert.deepEqual(view(store, "current").files, { "plan.md": "current", [earlier]: "newer" });
});

test("data errors are distinct from an exception in the host storage implementation", () => {
  const store = createStore();
  store.getItem = () => { throw new SyntaxError("host bug"); };
  assert.throws(() => view(store, "current"), /host bug/);
});

test("one unreadable record disables writes but other saved drafts are still visible", () => {
  for (const broken of ["a.md", "b.md"]) {
    const store = createStore();
    const before = openDrafts(initial, () => store);
    before.write("a.md", "A1");
    before.write("b.md", "B2");
    store.setItem("gotipe:react-markdown-example:v2:" + broken, "{");
    const saved = new Map(store.values);
    const good = broken === "a.md" ? "b.md" : "a.md";
    const next = openDrafts(initial, () => store);
    assert.equal(next.mode, "unavailable");
    assert.equal(next.write, undefined);
    assert.equal(next.files[broken], initial[broken]);
    assert.equal(next.files[good], good === "a.md" ? "A1" : "B2");
    assert.deepEqual(store.values, saved);
  }
});
