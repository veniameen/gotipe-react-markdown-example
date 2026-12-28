import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { linkSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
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

function run(files, flags = ["--latest", "private latest.md"], { stdin, link, expect = true } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "private-check-"));
  const names = ["private original.md", "private draft.md", "private latest.md", "private saved.md"];
  try {
    files.forEach((value, i) => {
      if (i === 3 && link !== undefined) linkSync(join(cwd, names[link]), join(cwd, names[i]));
      else writeFileSync(join(cwd, names[i]), value);
    });
    const args = [script, stdin ? "--stdin" : names[0], ...(expect ? ["--expect", names[1]] : []), ...flags];
    const child = spawnSync(process.execPath, args, { cwd, input: stdin, encoding: "utf8", timeout: 10000 });
    assert.ifError(child.error);
    assert.equal(child.signal, null);
    assert.deepEqual(readdirSync(cwd).sort(), names.slice(0, files.length).sort());
    files.forEach((value, i) => assert.deepEqual(readFileSync(join(cwd, names[i])), Buffer.from(value)));
    const output = child.stdout + child.stderr;
    assert.doesNotMatch(output, /private-check-|private (original|draft|latest|saved)\.md|confidential|private-agent|pending-review|Friday|Monday|План|\[\[map\]\]/);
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

const saved = ["--saved", "private saved.md"];
const latest = ["--latest", "private latest.md"];

function checkSaved(result, status) {
  const { output } = result;
  assert.equal(result.status, status, output);
  if (status === 0) {
    assert.equal(output.match(/^PASS /gm)?.length, 4);
    assert.match(output, /^PASS saved file$/m);
  } else {
    assert.doesNotMatch(output, /PASS saved file/);
    if (status === 1) assert.match(output, /^REVIEW saved file\b/m);
  }
}

test("a saved copy adds one check after the in-memory replay", () => {
  const files = [base, draft, current, draft];
  checkSaved(run(files, saved), 0);
  checkSaved(run(files, ["--one-word", ...saved, "--summary"]), 0);
});

test("a regenerated file can lose the edit even when the editor reopened it", () => {
  const result = run([base, draft, current, base], [...saved, "--summary"]);
  checkSaved(result, 1);
  assert.match(result.output, /PASS reopen/);
});

test("one second in the YAML distinguishes a draft edit from a later rebuild", () => {
  const before = "---\nupdated: 2026-12-27T18:00:00Z\n---\n" + body;
  const approved = before.replace("Friday", "Monday");
  const rebuilt = approved.replace("18:00:00Z", "18:00:01Z");
  const flags = ["--one-word", ...saved, "--summary"];
  checkSaved(run([before, approved, current, approved], flags), 0);
  const outputChanged = run([before, approved, current, rebuilt], flags);
  checkSaved(outputChanged, 1);
  assert.match(outputChanged.output, /PASS reopen/);
  assert.match(outputChanged.output, /YAML header differs\. The body matches the approved edit\./);
  assert.doesNotMatch(outputChanged.output, /updated:|18:00|Friday|Monday/);

  const draftChanged = run([before, rebuilt], ["--one-word", "--summary"]);
  assert.equal(draftChanged.status, 2, draftChanged.output);
  assert.match(draftChanged.output, /SKIP edit/);
});

test("saved output must match every byte including line endings and the byte order mark", () => {
  for (const text of [draft.trimEnd(), draft.replaceAll("\n", "\r\n"), "\ufeff" + draft, draft + "Unplanned.\n"]) {
    const result = run([base, draft, current, text], [...saved, "--summary"]);
    checkSaved(result, 1);
    assert.doesNotMatch(result.output, /Unplanned/);
  }
});

test("the saved copy needs the latest YAML and the task checked on the original line", () => {
  const files = [initial + duplicateTasks, initial + secondChecked, newer + duplicateTasks];
  const flags = [...latest, "--check", "6", ...saved, "--summary"];
  checkSaved(run([...files, newer + secondChecked], flags), 0);
  for (const text of [files[1], files[2], files[2].replace("[ ]", "[x]")]) {
    checkSaved(run([...files, text], flags), 1);
  }
  checkSaved(run([...files, newer + secondChecked], [...latest, "--check", "5", ...saved, "--summary"]), 2);
});

test("a piped revision can be compared with the saved copy", () => {
  const flags = ["--one-word", ...saved, "--summary"];
  checkSaved(run([current, draft, current, draft], flags, { stdin: base }), 0);
  checkSaved(run([current, draft, current, base], flags, { stdin: base }), 1);
  checkSaved(run([base, draft, current, draft], [...latest, ...flags], { stdin: base }), 2);
});

test("missing, invalid or oversized saved input stops the check", () => {
  const flags = [...saved, "--summary"];
  checkSaved(run([base, draft, current], flags), 2);
  for (const value of [Buffer.from([255]), draft + "\0", Buffer.alloc(1024 * 1024 + 1, 97)]) {
    checkSaved(run([base, draft, current, value], flags), 2);
  }
});

test("an input cannot stand in for the saved file, even under a hard link", () => {
  const files = [base, draft, current];
  for (const link of [0, 1, 2]) {
    checkSaved(run([...files, files[link]], [...latest, ...saved, "--summary"], { link }), 2);
  }
  checkSaved(run(files, ["--saved", "private draft.md", "--summary"]), 2);
});

test("saved file is a single final option for replay only", () => {
  const files = [base, draft, current, draft];
  for (const flags of [["--saved"], [...saved, "--one-word"], [...saved, ...latest], [...saved, ...saved]]) {
    checkSaved(run(files, [...flags, "--summary"]), 2);
  }
  checkSaved(run(files, [...saved, "--summary"], { expect: false }), 2);
});

test("a word edit keeps bold outside an adjacent link when the saved copy agrees", () => {
  const opening = initial + "\n**[guide](./private.md)**\nShip Friday.\n";
  const expected = opening.replace("Friday", "Monday");
  const moved = expected.replace("**[guide](./private.md)**", "[**guide**](./private.md)");
  for (const [file, code] of [[expected, 0], [moved, 1], [opening, 1], [expected.trimEnd(), 1]]) {
    const { output, status } = run([opening, expected, current, file], ["--one-word", ...saved, "--summary"]);
    assert.equal(status, code, output);
    assert.match(output, /PASS one word\nPASS reopen and save again/);
    assert.match(output, code === 0 ? /PASS saved file/ : /REVIEW saved file/);
    assert.doesNotMatch(output, /guide|private\.md/);
  }
  const standalone = run([opening, expected], ["--one-word", "--summary"]);
  assert.equal(standalone.status, 0, standalone.output);
  assert.match(standalone.output, /PASS one word\nPASS reopen and save again/);
  assert.doesNotMatch(standalone.output, /Saved bytes|PASS saved file/);
});

test("saved bytes are still reported separately when a wiki embed changes on save", () => {
  const opening = initial + "\nShip Friday. ![[map]]\n";
  const expected = opening.replace("Friday", "Monday");
  const flags = ["--one-word", ...saved, "--summary"];
  for (const [file, verdict] of [[expected, "match"], [opening, "differ from"], [expected.trimEnd(), "differ from"]]) {
    const { output, status } = run([opening, expected, current, file], flags);
    assert.equal(status, 1, output);
    assert.match(output, /REVIEW one word/);
    assert.ok(output.includes("Saved bytes " + verdict + " the expected output."), output);
    assert.doesNotMatch(output, /PASS saved file|PASS reopen|guide|private\.md/);
  }
  const standalone = run([opening, expected], ["--one-word", "--summary"]);
  assert.equal(standalone.status, 1, standalone.output);
  assert.doesNotMatch(standalone.output, /Saved bytes/);
});

test("matching a file never approves a skipped edit or a wrong checkbox", () => {
  const tasks = "- [ ] Ship __Friday__ now\n- [ ] Ship __Friday__ now\n";
  const edited = tasks.replace("Friday", "Monday");
  const result = run([tasks, edited, current, edited], ["--one-word", ...saved, "--summary"]);
  assert.equal(result.status, 2, result.output);
  assert.match(result.output, /SKIP edit\./);
  assert.match(result.output, /Saved bytes match the expected output\. The edit was not verified\./);
  assert.doesNotMatch(result.output, /PASS saved file|PASS one word/);

  const files = [initial + duplicateTasks, initial + secondChecked, newer + duplicateTasks];
  const flags = [...latest, "--check", "5", ...saved, "--summary"];
  for (const [file, verdict] of [[newer + secondChecked, "match"], [files[1], "differ from"]]) {
    const wrong = run([...files, file], flags);
    checkSaved(wrong, 2);
    assert.match(wrong.output, /SKIP edit\./);
    assert.ok(wrong.output.includes("Saved bytes " + verdict + " the expected output."), wrong.output);
    assert.doesNotMatch(wrong.output, /PASS checkbox|PASS reopen|Mobile|Website|\d/);
  }
});

test("invalid inputs do not produce a byte comparison", () => {
  for (const file of [Buffer.of(0xff), "private\0text"]) {
    const bad = run([base, draft, current, file], [...saved, "--summary"]);
    checkSaved(bad, 2);
    assert.doesNotMatch(bad.output, /Saved bytes/);
  }
});

test("a new header cannot hide a missing edit or a second body change", () => {
  for (const [actual, hint] of [
    [current, /The body matches the original\./],
    [current.replace("Friday", "Tuesday"), /The body differs from both/],
  ]) {
    const result = run([base, draft, current, actual], ["--one-word", ...saved, "--summary"]);
    checkSaved(result, 1);
    assert.match(result.output, /YAML header differs\./);
    assert.match(result.output, hint);
    assert.doesNotMatch(result.output, /Tuesday|byte \d|line \d|First difference/);
  }
});

test("compare the saved header to the latest copy and the body to the approved draft", () => {
  const flags = [...latest, "--one-word", ...saved];
  const files = [base, draft, current];
  const oldHeader = run([...files, draft], flags);
  checkSaved(oldHeader, 1);
  assert.match(oldHeader.output, /YAML header differs\. The body matches the approved edit\./);
  assert.match(oldHeader.output, /First difference at byte 5 on line 2/);
  const oldBody = run([...files, current], flags);
  checkSaved(oldBody, 1);
  assert.match(oldBody.output, /The body matches the original\./);
  assert.doesNotMatch(oldBody.output, /YAML header differs/);
  checkSaved(run([...files, current.replace("Friday", "Monday")], flags), 0);
});

test("distinguish a changed BOM, body line endings and an incomplete header", () => {
  const files = [base, draft, current];
  const marker = run([...files, "\ufeff" + draft], saved);
  checkSaved(marker, 1);
  assert.match(marker.output, /byte order mark differs\. The body matches the approved edit\./);
  assert.doesNotMatch(marker.output, /YAML header differs/);
  const changed = run([...files, "\ufeff" + draft.replaceAll("\n", "\r\n")], saved);
  checkSaved(changed, 1);
  assert.match(changed.output, /byte order mark differs\. Only line endings differ in the YAML header\./);
  assert.match(changed.output, /Only line endings differ from the approved body\./);
  const incomplete = run([...files, draft.replace("\n---\n", "\n")], saved);
  checkSaved(incomplete, 1);
  assert.doesNotMatch(incomplete.output, /body matches the approved edit/);
});

test("saved positions count UTF-8 bytes and CRLF lines without printing any text", () => {
  const original = "\ufeff---\r\nname: План 🍏\r\n---\r\n\r\nShip Friday.\r\n";
  const expected = original.replace("Friday", "Monday");
  const changed = expected.replace("Monday", "Tuesday");
  const files = [original, expected, current, changed];
  const local = run(files, saved);
  checkSaved(local, 1);
  const offset = Buffer.from(expected).indexOf("Monday");
  assert.ok(local.output.includes("First difference at byte " + (offset + 1) + " on line 5"));
  assert.doesNotMatch(local.output, /Tuesday|🍏|YAML header differs/);
  const summary = run(files, [...saved, "--summary"]);
  checkSaved(summary, 1);
  assert.doesNotMatch(summary.output, /First difference|Tuesday|🍏/);
  const short = run([original, expected, current, expected.slice(0, -2)], saved);
  checkSaved(short, 1);
  assert.match(short.output, /at the end of the saved file/);
});

test("the three included rebuild examples use the same approved edit", () => {
  const get = name => readFileSync(new URL("../samples/" + name + ".md", import.meta.url));
  const files = [get("PLAN"), get("EDITED"), get("LATEST")];
  const rebuilt = get("REBUILT");
  const flags = ["--one-word", ...saved, "--summary"];
  const header = run([...files, rebuilt], flags);
  checkSaved(header, 1);
  assert.match(header.output, /YAML header differs\. The body matches the approved edit\./);
  const reverted = run([...files, files[2]], flags);
  checkSaved(reverted, 1);
  assert.match(reverted.output, /YAML header differs\. The body matches the original\./);
  checkSaved(run([...files, rebuilt], [...latest, ...flags]), 0);
});

test("LF and CRLF still require review when the approved wording survived", () => {
  const convert = (text) => text.replaceAll("\n", "\r\n");
  for (const [source, edit, output] of [
    [base, draft, convert(draft)],
    [convert(base), convert(draft), draft],
  ]) {
    const result = run([source, edit, current, output], ["--one-word", ...saved, "--summary"]);
    checkSaved(result, 1);
    assert.match(result.output, /Only line endings differ in the YAML header\./);
    assert.match(result.output, /Only line endings differ from the approved body\./);
  }
});

test("a new header and line endings can accompany either version of the body", () => {
  for (const [word, version] of [["Monday", "approved"], ["Friday", "original"]]) {
    const rebuilt = current.replace("Friday", word).replaceAll("\n", "\r\n");
    const result = run([base, draft, current, rebuilt], ["--one-word", ...saved, "--summary"]);
    checkSaved(result, 1);
    assert.match(result.output, /YAML header differs\./);
    assert.ok(result.output.includes("Only line endings differ from the " + version + " body."));
  }
});

test("line ending hints never excuse an extra word, missing newline or extra space", () => {
  for (const changed of [draft.trimEnd(), draft.replace("Monday", "Tuesday"), draft + " "]) {
    const rebuilt = changed.replaceAll("\n", "\r\n");
    const result = run([base, draft, current, rebuilt], ["--one-word", ...saved, "--summary"]);
    checkSaved(result, 1);
    assert.match(result.output, /The body differs from both/);
    assert.doesNotMatch(result.output, /line endings differ from the|Tuesday/);
  }
});

test("the first-use example finds exactly one extra second after a rebuild", () => {
  const sample = name => readFileSync(new URL("../samples/" + name + ".md", import.meta.url), "utf8");
  const original = sample("BEFORE");
  const approved = sample("DRAFT");
  const output = sample("BUILD");
  assert.notEqual(approved, original);
  assert.notEqual(output, approved);
  assert.equal(approved, original.replace("Friday", "Monday"));
  assert.equal(output, approved.replace("18:00:00Z", "18:00:01Z"));
  const pair = run([original, approved], ["--one-word", "--summary"]);
  assert.equal(pair.status, 0, pair.output);
  assert.match(pair.output, /PASS one word\nPASS reopen and save again/);
  assert.doesNotMatch(pair.output, /saved file|YAML/);
  const flags = ["--one-word", ...saved, "--summary"];
  const three = run([original, approved, current, output], flags);
  checkSaved(three, 1);
  assert.match(three.output, /REVIEW saved file\. The YAML header differs\. The body matches the approved edit\./);
  assert.doesNotMatch(three.output, /Sam|updated|18:00|\d/);
  checkSaved(run([original, approved, current, approved], flags), 0);
  const early = run([original, output], ["--one-word", "--summary"]);
  assert.equal(early.status, 2, early.output);
  assert.match(early.output, /SKIP edit\. The YAML header already differs in the draft\. The body also changed\./);
  assert.match(early.output, /Try the body edit alone on a fresh copy\. Use --saved to check the rebuilt file\./);
  assert.doesNotMatch(early.output, /PASS one word|PASS reopen|Sam|updated|18:00|\d/);
  const matching = run([original, output, current, output], flags);
  assert.equal(matching.status, 2);
  assert.match(matching.output, /SKIP edit\. The YAML header already differs in the draft\./);
  assert.match(matching.output, /Saved bytes match the expected output\. The edit was not verified\./);
  assert.doesNotMatch(matching.output, /PASS one word|PASS saved file|REVIEW saved file|Sam|updated|18:00|\d/);
});

test("a skipped draft can still reveal which header and body survived the build", () => {
  const source = "---\nupdated: 2026-12-27T18:00:00Z\n---\n\nShip Friday.\n";
  const edit = source.replace("Friday", "Monday");
  const changed = edit.replace("18:00:00Z", "18:00:01Z");
  for (const [file, header, text] of [
    [edit, "matches the original", "matches the draft"],
    [changed, "matches the draft", "matches the draft"],
    [changed.replace("Monday", "Friday"), "matches the draft", "matches the original"],
    [source, "matches the original", "matches the original"],
    [changed.replace("01Z", "02Z").replace("Monday", "Tuesday"), "differs from both", "differs from both"],
  ]) {
    const result = run([source, changed, current, file], ["--one-word", ...saved, "--summary"]);
    checkSaved(result, 2);
    assert.match(result.output, /SKIP edit\. The YAML header already differs in the draft\. The body also changed\./);
    assert.ok(result.output.includes("The saved YAML header " + header), result.output);
    assert.ok(result.output.includes("The saved body " + text), result.output);
    assert.match(result.output, /The edit was not verified\./);
    assert.doesNotMatch(result.output, /--saved|approved|PASS one word|PASS reopen|REVIEW saved|updated|Tuesday|\d/);
  }
});

test("a skipped header comparison keeps BOM and line endings separate from content", () => {
  const changed = newer + draft.slice(initial.length);
  const output = "\ufeff" + draft.replaceAll("\n", "\r\n");
  const result = run([base, changed, current, output], [...saved, "--summary"]);
  checkSaved(result, 2);
  assert.match(result.output, /byte order mark differs/);
  assert.match(result.output, /Only line endings differ between the saved YAML header and the original\./);
  assert.match(result.output, /Only line endings differ between the saved body and the draft\./);
  assert.doesNotMatch(result.output, /--saved|approved|matches the draft|matches the original/);
  const same = run([base, current, current, base], saved);
  checkSaved(same, 2);
  assert.match(same.output, /The saved body matches both the original and the draft\./);
});

test("avoid guessing which parts survived a skipped edit with an ambiguous saved header", () => {
  const changed = newer + draft.slice(initial.length);
  for (const file of ["", body, "---\nkey: [broken\n---\n" + body, "---\nkey: hidden\n" + body]) {
    const result = run([base, changed, current, file], ["--one-word", ...saved, "--summary"]);
    checkSaved(result, 2);
    assert.match(result.output, /Saved bytes differ from the expected output\. The edit was not verified\./);
    assert.doesNotMatch(result.output, /--saved|approved|saved YAML header|saved body|broken|hidden/);
  }
});
