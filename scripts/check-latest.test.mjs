import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));
const initial = "---\nstatus: confidential\n---\n";
const newer = "---\n# private-agent\nstatus: 'pending-review'\n---\n";
const body = "\nShip Friday.\n";
const base = initial + body;
const draft = base.replace("Friday", "Monday");
const current = newer + body;

function run(files, flags = ["--latest", "private latest.md"]) {
  const cwd = mkdtempSync(join(tmpdir(), "private-check-"));
  const names = ["private original.md", "private draft.md", "private latest.md"];
  try {
    files.forEach((value, i) => writeFileSync(join(cwd, names[i]), value));
    const args = [script, names[0], "--expect", names[1], ...flags];
    const child = spawnSync(process.execPath, args, { cwd, encoding: "utf8", timeout: 10000 });
    assert.ifError(child.error);
    assert.equal(child.signal, null);
    assert.deepEqual(readdirSync(cwd).sort(), names.slice(0, files.length).sort());
    files.forEach((value, i) => assert.deepEqual(readFileSync(join(cwd, names[i])), Buffer.from(value)));
    const output = child.stdout + child.stderr;
    assert.doesNotMatch(output, /private-check-|private (original|draft|latest)\.md|confidential|private-agent|pending-review|Friday|Monday|План|\[\[map\]\]/);
    if (flags.includes("--summary")) assert.doesNotMatch(output, /(?:line|byte) \d/i);
    return { status: child.status, output };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("replays a body edit at the latest line and asks for review before saving", () => {
  const { status, output } = run([base, draft, current]);
  assert.equal(status, 0, output);
  assert.equal(output.match(/^PASS /gm)?.length, 3);
  assert.match(output, /PASS your edit on line 6\nPASS reopen/);
  assert.match(output, /review|inspect|verify|before (saving|writing)|check .*revision/i);
});

test("replays one list word after a link on the line below a newer YAML header", () => {
  const list = "\n- Check [the plan](./plan.md) on Friday.\n";
  const { status, output } = run([initial + list, initial + list.replace("Friday", "Monday"), newer + list]);
  assert.equal(status, 0, output);
  assert.match(output, /PASS your edit on line 6\nPASS reopen/);
  const conflict = run([initial + list, initial + list.replace("Friday", "Monday"), newer + list.trimEnd()]);
  assert.equal(conflict.status, 2, conflict.output);
  assert.doesNotMatch(conflict.output, /PASS your edit|PASS reopen/);
});

test("preserves BOM and CRLF when toggling the second of two identical tasks", () => {
  const tasks = "\n- [ ] План 📝\n- [ ] План 📝";
  const toggled = tasks.replace(/\[ \] План 📝$/, "[x] План 📝");
  const files = [initial + tasks, initial + toggled, newer + tasks]
    .map((text) => "\ufeff" + text.replaceAll("\n", "\r\n"));
  const { status, output } = run(files, ["--latest", "private latest.md", "--summary"]);
  assert.equal(status, 0, output);
  assert.match(output, /PASS checkbox toggle\nPASS reopen/);
});

const duplicateTasks = "\n- [ ] План 📝\n- [ ] План 📝\n";
const secondChecked = duplicateTasks.replace(/\[ \] План 📝\n$/, "[x] План 📝\n");

function checkTask(files, action, line, status) {
  const { status: actual, output } = run(files, ["--latest", "private latest.md", action, line, "--summary"]);
  assert.equal(actual, status, output);
  assert.doesNotMatch(output, /\d|\.md|scripts\/|📝|Usage:/);
  if (status === 2) {
    assert.match(output, /SKIP edit\./);
    assert.doesNotMatch(output, /PASS checkbox|PASS your edit|PASS reopen/);
  } else {
    assert.equal(output.match(/^PASS /gm)?.length, 3);
  }
  return output;
}

test("checks the original second task when a longer YAML puts the first task on its old line", () => {
  const files = [initial + duplicateTasks, initial + secondChecked, newer + duplicateTasks]
    .map((text) => "\ufeff" + text.replaceAll("\n", "\r\n"));
  assert.match(checkTask(files, "--check", "6", 0), /PASS checkbox checked\nPASS reopen/);
  checkTask(files, "--check", "7", 2);
  checkTask(files, "--uncheck", "6", 2);
  const firstChecked = files[0].replace("[ ]", "[x]");
  checkTask([files[0], firstChecked, files[2]], "--check", "6", 2);
});

test("unchecks the original second task when a shorter YAML moves it up one line", () => {
  const checked = secondChecked.replace("[ ]", "[x]");
  const firstChecked = duplicateTasks.replace("[ ]", "[x]");
  const files = [newer + checked, newer + firstChecked, initial + checked];
  assert.match(checkTask(files, "--uncheck", "7", 0), /PASS checkbox unchecked\nPASS reopen/);
  checkTask(files, "--uncheck", "6", 2);
  checkTask(files, "--check", "7", 2);
});

test("task intent cannot override a wording edit, a changed draft header or a conflicting body", () => {
  const original = initial + duplicateTasks;
  const latest = newer + duplicateTasks;
  checkTask([original, original.replace("План", "Friday"), latest], "--check", "5", 2);
  checkTask([original, newer + secondChecked, latest], "--check", "6", 2);
  checkTask([original, initial + secondChecked, latest.replace("[ ]", "[x]")], "--check", "6", 2);
});

test("requires an isolated front matter change and an unchanged draft header", () => {
  for (const files of [
    [base, draft, base],
    [base, base, current],
    [base, draft, current.replace("Friday", "Thursday").replace(newer, initial)],
    [body, body.replace("Friday", "Monday"), current],
    [base, draft, body],
    [base, draft, "---\nstatus: confidential\n" + body],
    [base, draft, "\ufeff" + current],
    [base, "\ufeff" + draft, current],
    [base, draft.replace(initial, newer), current],
    [base, draft, current.replace("Friday", "Thursday")],
    [base, draft, current.replace("Friday", "Monday")],
    [base, draft, current.slice(0, -1)],
    [base, draft, current.replaceAll("\n", "\r\n")],
  ]) {
    const { status, output } = run(files);
    assert.equal(status, 2, output);
    assert.doesNotMatch(output, /^PASS |Usage:/m);
  }
});

test("rejects invalid current input and malformed arguments before replay", () => {
  for (const files of [[base, draft], [base, draft, Buffer.from([255])], [base, draft, current + "\0"]]) {
    const { status, output } = run(files);
    assert.equal(status, 2, output);
    assert.doesNotMatch(output, /^PASS |Usage:/m);
  }
  const latest = ["--latest", "private latest.md"];
  for (const flags of [
    ["--latest"], ["--latest", "--toggle"], [...latest, "--roundtrip"], [...latest, "--toggle", "4"],
    [...latest, "--check", "0"], [...latest, "--uncheck", "3.5"], [...latest, "--check", "9007199254740992"],
    [...latest, "--check", "4", "--uncheck", "4"], ["--check", "4", ...latest],
  ]) {
    const { status, output } = run([base, draft, current], flags);
    assert.equal(status, 2, output);
    assert.match(output, /Usage:/);
    assert.doesNotMatch(output, /^PASS /m);
  }
});

test("keeps unsupported edits and unexpected writer changes distinct", () => {
  const skip = run([base, draft + "Extra paragraph.\n", current]);
  assert.equal(skip.status, 2, skip.output);
  assert.match(skip.output, /SKIP/);
  assert.doesNotMatch(skip.output, /PASS reopen/);
  const files = [base, draft, current].map((text) => text.replace(".\n", ". ![[map]]\n"));
  const review = run(files, ["--latest", "private latest.md", "--summary"]);
  assert.equal(review.status, 1, review.output);
  assert.match(review.output, /REVIEW/);
  assert.doesNotMatch(review.output, /PASS reopen/);
});

test("the three included files replay the edit on the line shown in the guide", () => {
  const args = ["samples/PLAN.md", "--expect", "samples/EDITED.md", "--latest", "samples/LATEST.md"];
  const child = spawnSync(process.execPath, [script, ...args], {
    cwd: new URL("../", import.meta.url), encoding: "utf8", timeout: 10000,
  });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  assert.match(child.stdout, /PASS open and save\nPASS your edit on line 9\nPASS reopen/);
});

test("the release example distinguishes Mobile from Website after the header grows", () => {
  const args = [script, "samples/RELEASE.md", "--expect", "samples/CHECKED.md", "--latest", "samples/UPDATED.md", "--check"];
  const verbose = spawnSync(process.execPath, [...args, "9"], {
    cwd: new URL("../", import.meta.url), encoding: "utf8", timeout: 10000,
  });
  assert.ifError(verbose.error);
  assert.equal(verbose.status, 0, verbose.stderr);
  assert.match(verbose.stdout, /PASS checkbox checked on line 10 \(original line 9\)\nPASS reopen/);
  for (const [line, status] of [["9", 0], ["6", 2]]) {
    const child = spawnSync(process.execPath, [...args, line, "--summary"], {
      cwd: new URL("../", import.meta.url), encoding: "utf8", timeout: 10000,
    });
    assert.ifError(child.error);
    const output = child.stdout + child.stderr;
    assert.equal(child.status, status, output);
    assert.doesNotMatch(output, /\d|\.md|Mobile|Website|Check the links/i);
    if (status === 0) assert.match(output, /PASS open and save\nPASS checkbox checked\nPASS reopen/);
    else {
      assert.match(output, /SKIP edit\./);
      assert.doesNotMatch(output, /PASS checkbox|PASS reopen/);
    }
  }
});

test("one word follows a list item past a growing YAML header while keeping the new text private", () => {
  const list = "\n- Check [the plan](./plan.md) on Friday.\n";
  const files = [initial + list, initial + list.replace("Friday", "Monday"), newer + list]
    .map((text) => "\uFEFF" + text.replaceAll("\n", "\r\n"));
  const flags = ["--latest", "private latest.md", "--one-word"];
  const verbose = run(files, flags);
  assert.equal(verbose.status, 0, verbose.output);
  assert.match(verbose.output, /PASS one word on line 6\b/);
  assert.equal(verbose.output.match(/^PASS /gm)?.length, 3);
  const summary = run(files, [...flags, "--summary"]);
  assert.equal(summary.status, 0, summary.output);
  assert.match(summary.output, /PASS one word\nPASS reopen/);
  assert.doesNotMatch(summary.output, /\d|\.md|scripts\//);
});

test("one word cannot hide an extra draft edit or a concurrent body change behind the new header", () => {
  const flags = ["--latest", "private latest.md", "--one-word", "--summary"];
  for (const files of [
    [base, draft.replace("Ship", "Send"), current],
    [base, draft, current.replace("Friday", "Thursday")],
    [base, draft.replace(initial, newer), current],
    [initial + duplicateTasks, initial + secondChecked, newer + duplicateTasks],
  ]) {
    const { status, output } = run(files, flags);
    assert.equal(status, 2, output);
    assert.match(output, /SKIP edit\./);
    assert.doesNotMatch(output, /PASS one word|PASS reopen|Thursday|📝|\d/);
  }
});
