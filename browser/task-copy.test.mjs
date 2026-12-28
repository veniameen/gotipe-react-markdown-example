import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { openTaskPlan } from "./task-copy.mjs";

function sample(name) {
  return readFileSync(new URL(`../samples/${name}.md`, import.meta.url));
}

async function bytes(blob) {
  return Buffer.from(await blob.arrayBuffer());
}

test("the release plan checks Mobile even though Website has the same task label", async () => {
  const original = new File([sample("RELEASE")], "plan.md");
  const plan = await openTaskPlan(original);
  assert.deepEqual(plan.tasks, [{ line: 6, checked: false }, { line: 9, checked: false }]);
  const result = await plan.setChecked(9, true);
  assert.equal(result.status, "ready");
  assert.ok(result.copy instanceof Blob);
  assert.deepEqual(await bytes(result.copy), sample("CHECKED"));
  const reopened = new File([sample("CHECKED")], "another-name.md");
  assert.equal(await result.matches(reopened), true);
  assert.equal(await result.matches(original), false);
  assert.deepEqual(await bytes(original), sample("RELEASE"));
  const saved = await openTaskPlan(reopened);
  assert.deepEqual(await saved.setChecked(9, true), { status: "unchanged" });
  const undone = await saved.setChecked(9, false);
  assert.equal(undone.status, "ready");
  assert.deepEqual(await bytes(undone.copy), sample("RELEASE"));
});

test("a nested edit preserves BOM, CRLF, Unicode and the other copy of the label", async () => {
  const item = "  - [ ] План e\u0301 🍏";
  const prefix = ["\ufeff---", "id: 0042", "---", "", "- [ ] Verify", item, ""].join("\r\n");
  const original = prefix + item;
  const expected = prefix + item.replace("[ ]", "[x]");
  const plan = await openTaskPlan(new Blob([original]));
  const result = await plan.setChecked(7, true);
  assert.equal(result.status, "ready");
  assert.deepEqual(await bytes(result.copy), Buffer.from(expected));
  for (const changed of [expected.slice(1), expected.replaceAll("\r\n", "\n"), expected + "\n",
    expected.normalize("NFC"), expected.replace("0042", "0043"), original.replace(item, item.replace("[ ]", "[x]"))]) {
    assert.equal(await result.matches(new Blob([changed])), false);
  }
});

test("simultaneous edits each start with the opening bytes", async () => {
  const source = sample("SUBTASKS").toString();
  const plan = await openTaskPlan(new Blob([source]));
  const [first, second] = await Promise.all([plan.setChecked(4, false), plan.setChecked(5, true)]);
  assert.equal(first.status, "ready");
  assert.equal(second.status, "ready");
  assert.equal(await first.copy.text(), source.replace("[x] Open", "[ ] Open"));
  assert.equal(await second.copy.text(), source.replace("[ ] Follow", "[x] Follow"));
  assert.equal(await first.matches(second.copy), false);
  assert.deepEqual(await plan.setChecked(4, true), { status: "unchanged" });
});

test("quotes, fences and mixed lists do not offer a copy", async () => {
  for (const text of ["> - [ ] Ship", "~~~md\n- [ ] Ship\n~~~", "- Ship\n  - [ ] Verify"]) {
    const plan = await openTaskPlan(new Blob([text]));
    assert.deepEqual(plan.tasks, []);
    assert.deepEqual(await plan.setChecked(text.includes("\n") ? 2 : 1, true), { status: "missing" });
  }
});

test("checking an indented row preserves CRLF, the wiki label and the neighboring capital X", async () => {
  const source = sample("INDENTED");
  const expected = "  - [X] Read [[guide]]\r\n  - [x] Write the summary\r\n";
  const plan = await openTaskPlan(new Blob([source]));
  const result = await plan.setChecked(2, true);
  assert.equal(result.status, "ready");
  assert.deepEqual(await bytes(result.copy), Buffer.from(expected));
  assert.equal(await result.matches(new Blob([expected])), true);
  for (const altered of [expected.trimStart(), expected.replace("[X]", "[x]")]) {
    assert.equal(await result.matches(new Blob([altered])), false);
  }
  const reopened = await openTaskPlan(result.copy);
  const undone = await reopened.setChecked(2, false);
  assert.equal(undone.status, "ready");
  assert.deepEqual(await bytes(undone.copy), source);
});

test("losing indentation on a row with a reference link withholds the edited file", async () => {
  const source = "  - [x] [Read guide][ref]\n  - [ ] Write the summary\n\n[ref]: guide.md\n";
  const plan = await openTaskPlan(new Blob([source]));
  assert.deepEqual(plan.tasks, [{ line: 1, checked: true }, { line: 2, checked: false }]);
  assert.deepEqual(await plan.setChecked(2, true), { status: "review", stage: "edit" });
});

test("invalid selections cannot silently target a nearby row or coerce the direction", async () => {
  const plan = await openTaskPlan(new Blob([sample("CHECKLIST")]));
  assert.deepEqual(await plan.setChecked(2, true), { status: "missing" });
  for (const line of [0, -1, 3.5, "4", NaN, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(() => plan.setChecked(line, true));
  }
  for (const value of [0, 1, "false", null, undefined]) {
    await assert.rejects(() => plan.setChecked(4, value));
  }
});

test("invalid UTF-8, NUL and oversized files fail without exposing file names or contents", async () => {
  for (const invalid of [Uint8Array.of(0xc3, 0x28), "\0", "a".repeat(1024 * 1024)]) {
    const file = new File(["- [ ] private label\n", invalid], "private-name.md");
    await assert.rejects(() => openTaskPlan(file), (error) => {
      assert.doesNotMatch(String(error), /private label|private-name/);
      return true;
    });
  }
});
