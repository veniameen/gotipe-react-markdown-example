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
    if (after !== undefined) writeFileSync(join(cwd, copy), after);
    const args = [checker, pipe ? "--stdin" : file];
    if (after !== undefined) args.push("--expect", copy);
    args.push(...guard);
    if (summary) args.push("--summary");
    const result = spawnSync(process.execPath, args, { cwd, encoding: "utf8", input: pipe ? before : "" });
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    assert.doesNotMatch(output, /private|hidden|0042|https?:|секрет|📝/i);
    if (summary) assert.doesNotMatch(output, /\d|\.md|scripts\//i);
    if (status !== 0) assert.doesNotMatch(output, /PASS reopen|PASS checkbox|PASS your edit/);
    if (!pipe) assert.equal(readFileSync(join(cwd, file), "utf8"), before);
    if (after !== undefined) assert.equal(readFileSync(join(cwd, copy), "utf8"), after);
    assert.deepEqual(readdirSync(cwd).sort(), after === undefined ? [file] : pipe ? [copy] : [copy, file]);
    return output;
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}

test("one file checks or unchecks only the selected row even with duplicate labels", () => {
  assert.match(run(done, undefined, ["--check", "3"], 0), /PASS checkbox checked on line 3\nPASS reopen/);
  assert.match(run(done, undefined, ["--uncheck", "4"], 0), /PASS checkbox unchecked on line 4\nPASS reopen/);
  assert.match(run(done, undefined, ["--check", "4"], 2), /SKIP edit\..*already checked/i);
  assert.match(run(done, undefined, ["--uncheck", "3"], 2), /SKIP edit\..*already unchecked/i);
});

test("one-file summaries keep nested task positions private on changes and skips", () => {
  const src = "\uFEFF---\r\nname: секрет 📝\r\n---\r\n\r\n- [ ] hidden\r\n  - [ ] hidden 📝\r\n";
  const checked = src.replace("[ ] hidden 📝", "[x] hidden 📝");
  const opts = { summary: true };
  assert.match(run(src, undefined, ["--check", "6"], 0, opts), /PASS checkbox checked\nPASS reopen/);
  assert.match(run(checked, undefined, ["--uncheck", "6"], 0, opts), /PASS checkbox unchecked\nPASS reopen/);
  assert.match(run(checked, undefined, ["--check", "6"], 2, opts), /SKIP edit\..*already checked/i);
  assert.match(run(src, undefined, ["--uncheck", "6"], 2, opts), /SKIP edit\..*already unchecked/i);
});

test("one-file requests never infer task state from a non-task or a missing row", () => {
  for (const [source, flag, line] of [
    [done, "--check", "1"], [done, "--uncheck", "99"],
    ["~~~\n- [x] hidden\n~~~", "--check", "2"], ["- hidden\n- [ ] hidden", "--uncheck", "2"],
  ]) {
    const output = run(source, undefined, [flag, line], 2, { summary: true });
    assert.match(output, /SKIP edit\./);
    assert.doesNotMatch(output, /already (?:un)?checked/i);
  }
});

test("one-file task requests reject invalid lines and conflicting flags", () => {
  for (const flags of [["--check"], ["--uncheck", "0"], ["--check", "3.5"], ["--uncheck", "9007199254740992"],
    ["--check", "3", "--uncheck", "4"], ["--uncheck", "4", "--toggle", "4"]]) {
    assert.match(run(done, undefined, flags, 2), /Usage:/);
  }
});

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
  assert.match(run(plan, done, ["--latest", copy, "--check", "4"], 2), /SKIP edit\..*YAML/);
  for (const flags of [["--check"], ["--uncheck", "0"], ["--check", "3.5"], ["--check", "3", "--uncheck", "4"],
    ["--check", "9007199254740992"], ["--latest", copy, "--check"]]) {
    assert.match(run(plan, done, flags, 2), /Usage:/);
  }
  assert.match(run(plan, done, ["--latest", copy, "--check", "4"], 2, { pipe: true }), /Usage:/);
});

test("requesting the right direction cannot excuse a change to a neighboring row", () => {
  const src = "- [X] hidden\n- [ ] hidden\n";
  assert.match(run(src, undefined, ["--check", "1"], 2), /already checked/);
  assert.match(run(src, undefined, ["--uncheck", "1"], 0), /PASS checkbox unchecked on line 1/);
  const review = run(src, undefined, ["--check", "2"], 1, { summary: true });
  assert.match(review, /REVIEW checkbox checked first unexpected difference on another line/);
});
