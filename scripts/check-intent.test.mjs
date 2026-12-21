import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const checker = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));
const file = "private original.md";
const copy = "private edit.md";
const plan = "# Release\n\n- [ ] hidden **0042**\n- [ ] hidden **0042**\n";
const done = plan.replace(/\[ \](?=[^\n]*\n$)/, "[x]");

function run(before, after, guard, status, { pipe = false, summary = false } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "gotipe-intent-"));
  try {
    if (!pipe) writeFileSync(join(cwd, file), before);
    writeFileSync(join(cwd, copy), after);
    const args = [checker, pipe ? "--stdin" : file, "--expect", copy, ...guard];
    if (summary) args.push("--summary");
    const result = spawnSync(process.execPath, args, { cwd, encoding: "utf8", input: pipe ? before : "" });
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    assert.doesNotMatch(output, /private|hidden|0042|https?:|секрет|📝/i);
    if (summary) assert.doesNotMatch(output, /(?:line|byte) \d/i);
    if (status !== 0) assert.doesNotMatch(output, /PASS reopen|PASS checkbox|PASS your edit/);
    if (!pipe) assert.equal(readFileSync(join(cwd, file), "utf8"), before);
    assert.equal(readFileSync(join(cwd, copy), "utf8"), after);
    assert.deepEqual(readdirSync(cwd).sort(), pipe ? [copy] : [copy, file]);
    return output;
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}

test("requires the intended row even when both labels are identical", () => {
  assert.match(run(plan, done, ["--check", "4"], 0), /PASS checkbox checked on line 4\nPASS reopen/);
  assert.match(run(plan, done, ["--check", "3"], 2), /SKIP edit\..*line 4/);
  assert.match(run(plan, done, [], 0), /PASS your edit on line 4/);
});

test("distinguishes checking, unchecking and changing the wording on the same row", () => {
  assert.match(run(done, plan, ["--uncheck", "4"], 0), /PASS checkbox unchecked on line 4/);
  assert.match(run(done, plan, ["--check", "4"], 2), /SKIP edit\..*unchecked/);
  assert.match(run(plan, done, ["--uncheck", "4"], 2), /SKIP edit\..*checked/);
  const rename = plan.replace("hidden", "секрет");
  assert.match(run(plan, rename, ["--check", "3"], 2), /SKIP edit\..*wording/);
});

test("a piped original supports private checks of a nested task below YAML", () => {
  const src = "\uFEFF---\r\nname: секрет 📝\r\n---\r\n\r\n- [ ] hidden\r\n  - [ ] hidden 📝\r\n";
  const edit = src.replace("[ ] hidden 📝", "[x] hidden 📝");
  const opts = { pipe: true, summary: true };
  assert.match(run(src, edit, ["--check", "6"], 0, opts), /PASS checkbox checked\nPASS reopen/);
  assert.match(run(edit, src, ["--uncheck", "6"], 0, opts), /PASS checkbox unchecked\nPASS reopen/);
  assert.match(run(src, edit, ["--check", "5"], 2, opts), /SKIP edit\..*different line/);
  assert.match(run(src, edit, ["--uncheck", "6"], 2, opts), /SKIP edit\..*checked/);
});

test("extra edits and invalid task requests never qualify", () => {
  assert.match(run(plan, done.replace("[ ]", "[x]"), ["--check", "4"], 2), /SKIP edit/);
  assert.match(run(plan, plan, ["--check", "4"], 2), /SKIP edit/);
  for (const flags of [["--check"], ["--uncheck", "0"], ["--check", "3.5"], ["--check", "3", "--uncheck", "4"],
    ["--check", "9007199254740992"], ["--latest", copy, "--check", "4"]]) {
    assert.match(run(plan, done, flags, 2), /Usage:/);
  }
});
