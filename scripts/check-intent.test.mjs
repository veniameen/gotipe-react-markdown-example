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

test("checking a duplicate label leaves the neighboring capital X alone", () => {
  const src = "- [X] hidden\n- [ ] hidden\n";
  assert.match(run(src, undefined, ["--check", "1"], 2), /already checked/);
  assert.match(run(src, undefined, ["--uncheck", "1"], 0), /PASS checkbox unchecked on line 1/);
  const expected = src.replace("[ ]", "[x]");
  const checked = run(src, undefined, ["--check", "2"], 0, { summary: true });
  assert.match(checked, /PASS checkbox checked\nPASS reopen and save again/);
  assert.match(run(src, expected, ["--check", "2"], 0), /PASS checkbox checked on line 2\nPASS reopen/);
  const altered = expected.replace("[X]", "[x]");
  assert.match(run(src, altered, ["--check", "2"], 2), /SKIP edit\./);
});

test("requesting the right direction cannot excuse rewriting a neighboring capital X", () => {
  const src = "- [X] [hidden][ref]\n- [ ] hidden\n\n[ref]: https://example.com\n";
  const review = run(src, undefined, ["--check", "2"], 1, { summary: true });
  assert.match(review, /REVIEW checkbox checked first unexpected difference on another line/);
});

test("one word rejects a stale owner on the same line while ordinary replay still accepts the copy", () => {
  const src = "Owner: Casey. Status: queued.\n";
  const intended = src.replace("queued", "ready");
  const stale = intended.replace("Casey", "Jo");
  const replay = run(src, stale, [], 0);
  assert.match(replay, /PASS your edit on line 1\nPASS reopen/);
  assert.match(replay, /Check the diff.*--one-word/);
  assert.doesNotMatch(run(src, stale, [], 0, { summary: true }), /--one-word/);
  assert.match(run(src, intended, ["--one-word"], 0), /PASS one word on line 1\nPASS reopen/);
  for (const summary of [false, true]) {
    const output = run(src, stale, ["--one-word"], 2, { summary });
    assert.match(output, /SKIP edit\./);
    assert.doesNotMatch(output, /PASS one word|Casey|queued|ready|Owner:/);
  }
});

test("one word permits changes inside a token, including numbers and combining marks beside emoji", () => {
  for (const [before, after] of [
    ["draft", "drafting"], ["drafting", "draft"], ["stage", "stake"],
    ["a", "ba"], ["ba", "a"], ["𐐒", "𐐚"], ["0042", "0043"], ["cafe\u0301s", "cafe\u0300s"], ["секрет", "готово"],
  ]) {
    const note = (word) => "\uFEFF# hidden\r\n\r\n📝" + word + "📝\r\n";
    const output = run(note(before), note(after), ["--one-word"], 0);
    assert.match(output, /PASS one word on line 3\nPASS reopen/);
    assert.doesNotMatch(output, /готово|cafe|0043/);
  }
});

test("a piped list edit keeps the neighboring link, checkbox and location private", () => {
  const src = "- [ ] [hidden](./plan.md) cafe\u0301s 📝\n";
  const edit = src.replace("cafe\u0301s", "the\u0301s");
  const options = { pipe: true, summary: true };
  const output = run(src, edit, ["--one-word"], 0, options);
  assert.match(output, /PASS one word\nPASS reopen/);
  assert.doesNotMatch(output, /cafe|the\u0301s/);
  assert.match(run(src, edit.replace("[ ]", "[x]"), ["--one-word"], 2, options), /SKIP edit\./);
});

test("one word excludes punctuation, whitespace, extra or missing words, first text and task state", () => {
  const src = "Ship Friday.\n";
  for (const [before, after] of [
    [src, "Ship Friday!\n"], [src, "Ship Monday!\n"], [src, "Ship  Friday.\n"],
    [src, "ShipMonday.\n"], [src, "Ship on Friday.\n"], [src, "Ship.\n"],
    ["Sam-Jo.\n", "Cam-Mo.\n"], ["A. B.\n", "B. A.\n"],
    [src, "Ship Fri-day.\n"], [src, src], ["", "Ship\n"], [plan, done], [done, plan],
  ]) {
    const output = run(before, after, ["--one-word"], 2, { summary: true });
    assert.match(output, /SKIP edit\./);
    assert.doesNotMatch(output, /PASS one word|Friday|Monday/);
  }
});

test("one word requires an expected copy and cannot combine with a task request", () => {
  assert.match(run(plan, undefined, ["--one-word"], 2), /Usage:/);
  for (const flags of [
    ["--one-word", "--check", "4"], ["--uncheck", "4", "--one-word"],
    ["--one-word", "--toggle", "4"], ["--one-word", "--one-word"],
  ]) {
    assert.match(run(plan, done, flags, 2), /Usage:/);
  }
});

function practice(args, status) {
  const child = spawnSync(process.execPath, [checker, ...args], {
    cwd: new URL("../", import.meta.url), encoding: "utf8", timeout: 10000,
  });
  assert.ifError(child.error);
  const output = child.stdout + child.stderr;
  assert.equal(child.status, status, output);
  assert.doesNotMatch(output, /private|Friday|Monday|Sam\.|Jo\.|https?:/);
  return output;
}

test("the two downloadable drafts differ by one word and two words respectively", () => {
  const original = ["samples/FRIDAY.md", "--expect"];
  for (const [name, sentence] of [
    ["FRIDAY", "Ship Friday with Sam."], ["MONDAY", "Ship Monday with Sam."], ["MONDAY-JO", "Ship Monday with Jo."],
  ]) {
    assert.equal(readFileSync(new URL("../samples/" + name + ".md", import.meta.url), "utf8"), sentence + "\n");
  }
  assert.match(practice([...original, "samples/MONDAY.md", "--one-word"], 0), /PASS one word on line 1\nPASS reopen/);
  const both = [...original, "samples/MONDAY-JO.md"];
  assert.match(practice([...both, "--one-word"], 2), /SKIP edit\./);
  assert.match(practice(both, 0), /PASS your edit on line 1/);
});

test("a missing file suggests a runnable example with the same edit constraint", () => {
  for (const [options, expected] of [
    [["--one-word"], "PASS one word on line 1"],
    [["--latest", copy, "--one-word"], "PASS one word on line 9 (original line 8)"],
    [["--check", "4"], "PASS checkbox checked on line 9"],
    [["--uncheck", "4"], "PASS checkbox unchecked on line 9"],
    [["--latest", copy, "--check", "4"], "PASS checkbox checked on line 10 (original line 9)"],
  ]) {
    const output = practice([file, "--expect", copy, ...options], 2);
    const [, args] = output.match(/^node scripts\/check-plan\.mjs (samples\/.*)$/m) ?? [];
    assert.ok(args, output);
    assert.ok(practice(args.split(" "), 0).includes(expected), args);
  }
  const missing = ["samples/FRIDAY.md", "--expect", copy, "--one-word"];
  assert.match(practice(missing, 2), /MONDAY\.md --one-word/);
  assert.doesNotMatch(practice([...missing, "--summary"], 2), /--one-word|\.md|scripts\//);
  assert.match(practice([...missing, "--saved", file], 2), /--saved.*separate/);
  assert.doesNotMatch(practice([file, "--expect", copy, "--latest", copy, "--uncheck", "4"], 2), /samples\//);
});

test("the downloaded plan names the requested edit and never prints either word", () => {
  const args = ["samples/FRIDAY.md", "--expect", "samples/MONDAY.md", "--word-plan", "samples/CHANGE.txt"];
  assert.match(practice(args, 0), /PASS planned word on line 1\nPASS reopen/);
  args[2] = "samples/MONDAY-JO.md";
  assert.match(practice(args, 2), /^SKIP edit\./);
});

function checkWordPlan(original, draft, instruction, status, { latest, saved, pipe, verbose } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "gotipe-word-plan-"));
  const files = new Map([[copy, draft]]);
  const args = [checker, pipe ? "--stdin" : file, "--expect", copy];
  if (!pipe) files.set(file, original);
  if (latest !== undefined) {
    files.set("private latest.md", latest);
    args.push("--latest", "private latest.md");
  }
  if (instruction !== undefined) files.set("private change.txt", instruction);
  args.push("--word-plan", "private change.txt");
  if (saved !== undefined) {
    files.set("private build.md", saved);
    args.push("--saved", "private build.md");
  }
  if (!verbose) args.push("--summary");
  try {
    for (const [name, data] of files) writeFileSync(join(cwd, name), data);
    const child = spawnSync(process.execPath, args, { cwd, encoding: "utf8", input: pipe ? original : "", timeout: 10000 });
    assert.ifError(child.error);
    const output = child.stdout + child.stderr;
    assert.equal(child.status, status, output);
    assert.doesNotMatch(output, /private|Friday|Monday|\bSam\b|secret|Январ|Феврал|📝|секрет|https?:/i);
    if (!verbose) assert.doesNotMatch(output, /(?:line|byte) \d|\.md|scripts\//i);
    if (status === 2) assert.doesNotMatch(output, /PASS planned|PASS reopen|PASS saved/);
    assert.deepEqual(readdirSync(cwd).sort(), [...files.keys()].sort());
    for (const [name, data] of files) assert.deepEqual(readFileSync(join(cwd, name)), Buffer.from(data));
    return output;
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}

test("a matching build cannot hide the wrong word, line or direction", () => {
  const src = "Ship Friday with Sam.\r\n\r\nShip Friday with Sam.\r\n";
  const right = src.replace("Friday", "Monday");
  const task = "1 Friday Monday";
  const other = src.replace("Sam", "Jo");
  assert.match(run(src, other, ["--one-word"], 0), /PASS one word/);
  for (const draft of [other, src.replace(/Friday with Sam\.\r\n$/, "Monday with Sam.\r\n"),
    right.replace("Monday", "Tuesday"), right.replaceAll("\r", ""), right + " ", src]) {
    assert.match(checkWordPlan(src, draft, task, 2, { saved: draft }), /^SKIP edit\./);
  }
  assert.match(checkWordPlan(right, src, task, 2), /SKIP/);
  assert.match(checkWordPlan(src, right, task, 0, { saved: right, pipe: true }), /PASS planned word\nPASS reopen.*\nPASS saved file/);
  assert.match(checkWordPlan(src, right, task, 1, { saved: other }), /REVIEW saved file/);
});

test("use the original line before a YAML-only change, including the BOM and blank lines", () => {
  const src = "\uFEFF---\r\nslug: 0042\r\n---\r\n\r\n📝 секрет Январь.\r\n";
  const task = "\uFEFF5 Январь Февраль\r\n";
  const draft = src.replace("Январь", "Февраль");
  const latest = src.replace("slug:", "secret: true\r\nslug:");
  const saved = latest.replace("Январь", "Февраль");
  assert.match(checkWordPlan(src, draft, task, 0, { latest, saved, verbose: true }),
    /PASS planned word on line 6 \(original line 5\)\nPASS reopen.*\nPASS saved file/);
  assert.match(checkWordPlan(src, draft, task.replace("5", "6"), 2, { latest, saved }), /SKIP/);
  assert.match(checkWordPlan(src, draft, task, 1, { latest, saved: draft }), /REVIEW saved file/);
});

test("match exact Unicode tokens once on the selected line and retain GoTipe's edit rules", () => {
  const a = "Friday2 Friday e\u0301.\n";
  const b = "Friday2 Monday e\u0301.\n";
  assert.match(checkWordPlan(a, b, "1 Friday Monday\n", 0), /PASS planned word/);
  assert.match(checkWordPlan(a, a.replace("e\u0301", "é"), "1 e\u0301 é", 0), /PASS planned word/);
  for (const src of ["Friday Friday", "Friday2", "Friday\u0301", "xFriday", "friday", "~~~\nFriday\n~~~"]) {
    const row = src.startsWith("~~~") ? 2 : 1;
    assert.match(checkWordPlan(src, src.replace(/friday/i, "Monday"), row + " Friday Monday", 2), /SKIP/);
  }
});

test("reject malformed or missing word plans and conflicting actions", () => {
  for (const instruction of [undefined, "", "0 Friday Monday", "1.5 Friday Monday", "9007199254740992 Friday Monday",
    "1 Friday Monday\n\n", "1 Friday Monday secret", "1 Friday Monday\n1 Friday Monday", "1 Friday Friday",
    "1 Friday Mon-day", "1 Friday Monday\0", Buffer.from([255])]) {
    checkWordPlan("Friday", "Monday", instruction, 2);
  }
  for (const flags of [["--word-plan"], ["--word-plan", "--one-word"], ["--one-word", "--word-plan", file],
    ["--check", "1", "--word-plan", file], ["--word-plan", file, "--uncheck", "1"]]) {
    assert.match(run("Friday", "Monday", flags, 2), /Usage:/);
  }
});

test("replay an approved word in emphasis, reopen the exact spelling and check the independent save", () => {
  for (const [body, expected, task] of [
    ["[03:12] Due __Friday__ now.", "[03:12] Due __Monday__ now.", "Friday Monday"],
    ["Ship *Friday*.", "Ship *Monday*.", "Friday Monday"],
    ["- [ ] **Friday** [guide](./secret)", "- [ ] **Monday** [guide](./secret)", "Friday Monday"],
    ["* 📝 __в Январе__.", "* 📝 __в Феврале__.", "Январе Феврале"],
    ["1. **cafe\u0301**.", "1. **café**.", "cafe\u0301 café"],
    ["A ***day***.", "A ***days***.", "day days"],
    ["__days__ at noon", "__day__ at noon", "days day"],
    ["Choose [Map<Key,Value>](./map) on __Friday__.", "Choose [Map<Key,Value>](./map) on __Monday__.", "Friday Monday"],
  ]) {
    const wrap = (s) => "\ufeff---\r\nid: 0042\r\n---\r\n\r\n" + s + "\r\n\r\nFriday\r\n";
    const source = wrap(body);
    const draft = wrap(expected);
    assert.match(checkWordPlan(source, draft, "5 " + task, 0, { saved: draft }),
      /PASS planned word with emphasis\nPASS reopen and save again\nPASS saved file/);
  }
});

test("a planned word in emphasis still requires identical bytes outside the change", () => {
  const src = "[03:12] Due __Friday__ [doc](./secret).\n";
  const draft = src.replace("Friday", "Monday");
  const task = "1 Friday Monday";
  for (const other of [draft.replaceAll("__", "**"), draft.replace("secret", "public"), draft.replace("[03", "\\[03"), draft.trimEnd()]) {
    assert.match(checkWordPlan(src, other, task, 2, { saved: other }), /SKIP/);
    const out = checkWordPlan(src, draft, task, 1, { saved: other });
    assert.match(out, /REVIEW saved file/);
    assert.doesNotMatch(out, /PASS saved file/);
  }
  assert.match(run(src, draft, [], 2), /SKIP/);
  assert.match(run(src, draft, ["--one-word"], 2), /SKIP/);
});

test("do not replay a link, code, ambiguous, partial or nested word as a planned emphasis edit", () => {
  for (const body of [
    "[**Friday**](./secret)", "[label](./Friday)", "Use `__Friday__`.", "~~Friday~~",
    "See __Friday__ [doc](./Friday).", "foo**Friday**bar", "__Friday__**a**",
    "~~~\n__Friday__\n~~~", "- [ ] Parent\n  - [ ] __Friday__", "- __Friday__\n  other text",
    "---\nname: __Friday__\n---\n\nBody.",
  ]) {
    const row = body.slice(0, body.indexOf("Friday")).split("\n").length;
    const draft = body.replace("Friday", "Monday");
    assert.match(checkWordPlan(body, draft, row + " Friday Monday", 2, { saved: draft }), /SKIP/);
  }
});

test("use the original line for emphasized words after a newer YAML header", () => {
  const src = "\ufeff---\nid: 007\n---\n\n__Friday__\n";
  const draft = src.replace("Friday", "Monday");
  const latest = src.replace("id: 007", "id: 008\nwhen: Friday");
  const saved = latest.replace("__Friday__", "__Monday__");
  const task = "5 Friday Monday";
  assert.match(checkWordPlan(src, draft, task, 0, { saved, latest, verbose: true }),
    /PASS planned word with emphasis on line 6 \(original line 5\)/);
  assert.match(checkWordPlan(src, draft, task, 1, { saved: draft, latest }), /REVIEW saved file/);
});

test("a planned emphasis change preserves both heading styles and the surrounding file", () => {
  for (const header of ["Title __Friday__\r\n================", "## Title *Friday* ##"]) {
    const src = header + "\r\n\r\nBody with a [link](./secret).\r\n";
    const draft = src.replace("Friday", "Monday");
    const plan = "1 Friday Monday";
    assert.match(checkWordPlan(src, draft, plan, 0, { saved: draft }), /PASS planned word with emphasis/);
    const wrongLevel = draft.startsWith("#") ? draft.slice(1) : draft.replaceAll("=", "-");
    assert.match(checkWordPlan(src, wrongLevel, plan, 2, { saved: wrongLevel }), /SKIP/);
    assert.match(checkWordPlan(src, draft, plan, 1, { saved: wrongLevel }), /REVIEW saved file/);
  }
});
