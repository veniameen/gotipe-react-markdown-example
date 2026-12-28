import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const checker = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));

function tryEdit(source, edit, status, summary = false) {
  const dir = mkdtempSync(join(tmpdir(), "gotipe-subtask-"));
  const file = join(dir, "private-plan.md");
  const draft = join(dir, "private-copy.md");
  const toggle = typeof edit === "number";
  try {
    writeFileSync(file, source);
    if (!toggle) writeFileSync(draft, edit);
    const args = toggle ? ["--toggle", String(edit)] : ["--expect", draft];
    if (summary) args.push("--summary");
    const result = spawnSync(process.execPath, [checker, file, ...args], { encoding: "utf8", timeout: 10000 });
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    assert.doesNotMatch(output, /private-|secret|Verify|Привет|🗂|0042|https?:/);
    if (summary) assert.doesNotMatch(output, /[0-9]|\.md/);
    assert.equal(result.status, status, output);
    assert.equal(readFileSync(file, "utf8"), source);
    if (!toggle) assert.equal(readFileSync(draft, "utf8"), edit);
    assert.equal(readdirSync(dir).length, toggle ? 1 : 2);
    const header = summary ? "GoTipe Markdown [sample / own file]\n" : "";
    if (status === 0) {
      assert.ok(output.startsWith(header));
      assert.match(output.slice(header.length), /^PASS open and save\nPASS .+\nPASS reopen and save again\n$/);
    } else assert.doesNotMatch(output, /PASS reopen/);
    return output;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("the download can check one subtask without changing its parent or siblings", () => {
  const example = readFileSync(new URL("../samples/SUBTASKS.md", import.meta.url), "utf8");
  assert.equal(example.split("\n")[4], "  - [ ] Follow the download link");
  assert.match(tryEdit(example, 5, 0), /PASS checkbox toggle on line 5/);
  assert.match(tryEdit(example, 4, 0, true), /PASS checkbox toggle/);
  assert.match(tryEdit(example, 3, 0), /PASS checkbox toggle on line 3/);
  assert.match(tryEdit(example, 2, 2), /Check task lines 3, 4, 5, 6\./);
});

test("source offsets pick the correct duplicate even under a second level of tasks", () => {
  const item = "    - [ ] Привет 🗂 e\u0301";
  const plan = ["\ufeff---", "id: 0042", "---", "", "- [ ] Verify", "  - [ ] secret", item, item].join("\r\n");
  const draft = plan.slice(0, -item.length) + item.replace("[ ]", "[x]");
  assert.match(tryEdit(plan, 8, 0), /PASS checkbox toggle on line 8/);
  assert.match(tryEdit(plan, draft, 0, true), /PASS checkbox toggle/);
  assert.match(tryEdit(draft, plan, 0, true), /PASS checkbox toggle/);
  assert.match(tryEdit(plan, draft.replace("secret", "updated"), 2, true), /SKIP/);
  assert.match(tryEdit(plan, plan.replaceAll("[ ]", "[x]"), 2), /SKIP/);
});

test("a four-space subtask keeps the original indentation on toggle and replay", () => {
  const plan = "- [ ] Ship\n    - [ ] Verify\n";
  assert.match(tryEdit(plan, 2, 0), /PASS checkbox toggle on line 2/);
  assert.match(tryEdit(plan, plan.replace("[ ] Verify", "[x] Verify"), 0, true), /PASS checkbox toggle/);
});

test("a reference link in the parent can still cause an indentation change", () => {
  const plan = "- [ ] [Ship][ref]\n    - [ ] Verify\n\n[ref]: https://example.com";
  assert.match(tryEdit(plan, 2, 1), /REVIEW checkbox toggle/);
  assert.match(tryEdit(plan, plan.replace("[ ] Verify", "[x] Verify"), 1, true), /REVIEW checkbox toggle/);
});

test("task text, multiline tasks, quotes, mixed lists and imitation markers stay out of scope", () => {
  const plan = "- [ ] Ship\n  - [ ] Verify";
  assert.match(tryEdit(plan, plan.replace("Verify", "Publish"), 2, true), /SKIP/);
  for (const [source, line] of [
    [plan + "\n    more", 2], ["- Ship\n  - [ ] Verify", 2],
    ["- [ ] Ship\n  - Verify\n    - [ ] Third", 3],
    [plan + "\n  - Plain", 2], ["- [ ] Ship\n  - Verify", 1],
    ["> - [ ] Ship\n>   - [ ] Verify", 2], ["~~~\n" + plan + "\n~~~", 3],
    ["- [ ] Ship\n  - [ ] Verify [ ] secret", 3],
  ]) assert.match(tryEdit(source, line, 2, true), /SKIP/);
  assert.match(tryEdit(plan + " [ ] secret", plan + " [x] secret", 2, true), /SKIP/);
});

test("the documented subtask runs in a terminal without asking for a personal result", () => {
  const example = fileURLToPath(new URL("../samples/SUBTASKS.md", import.meta.url));
  const tty = "process.stdout.isTTY = true; process.stderr.isTTY = true;";
  const result = spawnSync(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(tty),
    checker, example, "--toggle", "5"], { encoding: "utf8", timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0);
  assert.equal(result.stdout, "PASS open and save\nPASS checkbox toggle on line 5\nPASS reopen and save again\n");
  assert.match(result.stderr, /--task-lines/);
  assert.doesNotMatch(result.stderr, /https?:|optional public/i);
});
