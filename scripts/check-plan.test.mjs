import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));

function run(...args) {
  const child = spawnSync(process.execPath, [script, ...args], {
    encoding: "utf8",
    timeout: 10000,
  });
  assert.ifError(child.error);
  assert.equal(child.signal, null);
  const output = child.stdout + child.stderr;
  assert.doesNotMatch(output, /confidential|private-note|\[\[map\]\]/);
  return { status: child.status, output };
}

function verified(result, edit, summary = false) {
  const title = summary ? "GoTipe Markdown [sample / own file]\n" : "";
  const output = title + "PASS open and save\nPASS " + edit + "\nPASS reopen and save again\n";
  assert.deepEqual(result, { status: 0, output });
}

// The writer can preserve an inline link but a reference can still require a full rewrite.
function withReference(source, line = 1) {
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.split(eol);
  lines[line - 1] += " [see][private-note]";
  return [...lines, "", "[private-note]: private-note.md"].join(eol);
}

function checkFile(source, ...args) {
  const dir = mkdtempSync(join(tmpdir(), "plan-check-"));
  const file = join(dir, "private-note.md");
  try {
    writeFileSync(file, source);
    const result = run(file, ...args);
    assert.deepEqual(readFileSync(file), Buffer.from(source));
    assert.deepEqual(readdirSync(dir), ["private-note.md"]);
    return result;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const helpLinks = [
  "https://github.com/veniameen/gotipe/issues/2",
  "https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i",
];

test("shows offline help without checking a file and gives a runnable first step", () => {
  const long = run("--help");
  assert.equal(long.status, 0);
  assert.deepEqual(run("-h"), long);
  assert.doesNotMatch(long.output, /File not found|^PASS |^REVIEW |^SKIP /m);
  const example = "node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md";
  assert.ok(long.output.split("\n").includes(example));
  assert.match(long.output, /--roundtrip/);
  assert.match(long.output, /checkbox/);
  assert.match(long.output, /UTF-8.*1 MiB/);
  assert.match(long.output, /public.*(private|omit)/i);
  assert.deepEqual(long.output.match(/https:\/\/\S+/g), helpLinks);
});

test("points to help on an error without printing user input or links", () => {
  const missing = run("private-note.md/missing-file.md");
  assert.match(missing.output, /File not found/);
  const missingTask = run("private-note.md/missing-file.md", "--toggle", "4");
  assert.equal(missingTask.status, 2);
  assert.match(missingTask.output, /node scripts\/check-plan\.mjs samples\/CHECKLIST\.md --toggle 4/);
  assert.doesNotMatch(missingTask.output, /PASS|https?:/);
  const hidden = run("private-note.md/missing-file.md", "--toggle", "4", "--summary");
  assert.deepEqual(hidden, { status: 2, output: "File not found.\n" });
  const review = checkFile("Next ![[map]]", "1");
  assert.equal(review.status, 1);
  assert.match(review.output, /first unexpected difference/);
  const errors = [missing, checkFile("# confidential"), run("--help", "private-note.md")];
  for (const error of errors) assert.equal(error.status, 2);
  for (const result of [...errors, review]) {
    assert.match(result.output, /node scripts\/check-plan\.mjs --help/);
    assert.doesNotMatch(result.output, /https?:|PASS reopen/);
  }
});

function terminal(args, stdout = true, stderr = true) {
  const setup = `process.stdout.isTTY = ${stdout}; process.stderr.isTTY = ${stderr};`;
  const child = spawnSync(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(setup),
    script, ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(child.error);
  assert.equal(child.signal, null);
  assert.doesNotMatch(child.stdout + child.stderr, /confidential|private-note/);
  return child;
}

test("the two website tasks run from help without prompting for feedback on samples", () => {
  const help = run("--help").output.split("\n");
  for (const [file, line, label] of [
    ["LAUNCH", "10", "Cut the release note"],
    ["MEETING", "6", "Write the migration guide"],
  ]) {
    const path = fileURLToPath(new URL(`../samples/${file}.md`, import.meta.url));
    const before = readFileSync(path, "utf8");
    assert.equal(before.split("\n")[Number(line) - 1], "- [ ] " + label);
    assert.ok(help.includes(`node scripts/check-plan.mjs samples/${file}.md --toggle ${line}`));
    const result = terminal([path, "--toggle", line]);
    assert.equal(result.status, 0);
    assert.match(result.stderr, /--task-lines/);
    assert.doesNotMatch(result.stderr, /https?:|optional public/i);
    assert.equal(result.stdout, `PASS open and save\nPASS checkbox toggle on line ${line}\nPASS reopen and save again\n`);
    assert.equal(readFileSync(path, "utf8"), before);
  }
});

test("a missing task in summary mode gives a local hint only in an interactive terminal", () => {
  const args = ["private-note.md/missing-file.md", "--toggle", "6", "--summary"];
  const result = terminal(args);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /^File not found\.\nReplace the path before --toggle/);
  assert.match(result.stderr, /--help/);
  assert.doesNotMatch(result.stderr, /\.md|[0-9/\\]|https?:|PASS/);
  for (const [out, err] of [[false, true], [true, false], [false, false]]) {
    const quiet = terminal(args, out, err);
    assert.equal(quiet.status, 2);
    assert.equal(quiet.stdout, "");
    assert.equal(quiet.stderr, "File not found.\n");
  }
});

function checkLinks(result, status) {
  assert.equal(result.status, status);
  assert.deepEqual(result.stderr.match(/https?:\/\/\S+/g), helpLinks);
  assert.match(result.stderr, /optional.*public.*GitHub.*sign.in/i);
  assert.match(result.stderr, /omit.*paths.*private.*credentials/i);
  assert.doesNotMatch(result.stdout, /https?:/);
}

test("offers the same two public routes for an edit and for a mismatch", () => {
  const dir = mkdtempSync(join(tmpdir(), "plan-check-"));
  const file = join(dir, "private-note.md");
  try {
    writeFileSync(file, "confidential\n");
    const success = terminal([file]);
    checkLinks(success, 0);
    assert.equal(success.stdout, run(file).output);
    assert.match(success.stderr, /did the edit/i);
    const saveOnly = terminal([file, "--roundtrip"]);
    checkLinks(saveOnly, 0);
    assert.match(saveOnly.stderr, /without edits/i);
    assert.doesNotMatch(saveOnly.stderr, /did the edit/i);
    writeFileSync(file, "  confidential\n");
    const review = terminal([file]);
    checkLinks(review, 1);
    assert.match(review.stderr, /help.*what changed/i);
    assert.doesNotMatch(review.stderr, /did the edit/i);
    assert.doesNotMatch(terminal([file, "--summary"]).stderr, /https?:/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("keeps help links out of samples, errors, incomplete checks, summaries and redirections", () => {
  const dir = mkdtempSync(join(tmpdir(), "plan-check-"));
  const file = join(dir, "private-note.md");
  try {
    writeFileSync(file, "confidential\n");
    for (const [out, err] of [[false, true], [true, false], [false, false]]) {
      const result = terminal([file], out, err);
      assert.equal(result.status, 0);
      assert.equal(result.stderr, "");
    }
    const sample = fileURLToPath(new URL("../samples/PLAN.md", import.meta.url));
    for (const args of [[file, "--summary"], [], ["--help"], [sample]]) {
      const result = terminal(args);
      assert.equal(result.status, 0);
      assert.equal(result.stderr, "");
    }
    for (const args of [[file, "0"], [file, "--expect", file]]) {
      const result = terminal(args);
      assert.equal(result.status, 2);
      assert.match(result.stderr, /--help/);
      assert.doesNotMatch(result.stdout + result.stderr, /https?:/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("checks no-op, one scoped edit and reopen on the built-in release plan", () => {
  verified(run(), "one insertion on line 10");
});

test("replays the sample handoff without changing the YAML, table or CRLF", () => {
  const plan = fileURLToPath(new URL("../samples/PLAN.md", import.meta.url));
  const copy = fileURLToPath(new URL("../samples/EDITED.md", import.meta.url));
  const before = readFileSync(plan, "utf8");
  const after = readFileSync(copy, "utf8");
  assert.ok(before.startsWith("---\r\nstart: 16:30\r\nid: 0042\r\n---\r\n"));
  assert.equal(before.split("\r\n")[7], "Update the schedule.");
  assert.ok(before.endsWith("| Alpha | [Run](./run.md) |\r\n"));
  assert.equal(after, before.replace("Update the schedule.", "Confirm the schedule."));

  for (const [result, edit] of [
    [run(plan), "one insertion"],
    [run(plan, "--expect", copy), "your edit"],
  ]) {
    verified(result, edit + " on line 8");
  }
  assert.equal(readFileSync(plan, "utf8"), before);
  assert.equal(readFileSync(copy, "utf8"), after);
});

test("checks an unchanged checklist with no paragraph available for an edit", () => {
  const lines = [
    "---", "agent:", "  code: 0042", "  time: 16:30", "---", "",
    "# План e\u0301 📝", "", "- [ ] Read [confidential](./link.md)", "- [x] Run tests",
  ];
  for (const bom of ["", "\ufeff"]) {
    for (const newline of ["\n", "\r\n"]) {
      for (const end of ["", newline]) {
        const result = checkFile(bom + lines.join(newline) + end, "--roundtrip");
        assert.equal(result.status, 0);
        assert.equal(result.output, "PASS open and save\nPASS reopen and save again\n");
      }
    }
  }
  const ordinary = checkFile(lines.join("\n"));
  assert.equal(ordinary.status, 2);
  assert.match(ordinary.output, /SKIP edit\..*--roundtrip/);
});

test("checks only unchanged bytes when an editable paragraph is present", () => {
  const text = "  confidential\r\n\r\nA plain line.";
  const result = checkFile(text, "--roundtrip");
  assert.equal(result.status, 0);
  assert.equal(result.output, "PASS open and save\nPASS reopen and save again\n");
  assert.equal(checkFile(text).status, 1);
  assert.equal(replay(text, text).status, 2);
});

test("rejects ambiguous roundtrip requests before trying either check", () => {
  for (const args of [["--roundtrip", "2"], ["2", "--roundtrip"], ["--roundtrip", "--expect", "draft"]]) {
    const result = checkFile("confidential", ...args);
    assert.equal(result.status, 2);
    assert.match(result.output, /Usage:.*--roundtrip/);
    assert.doesNotMatch(result.output, /PASS/);
  }
  for (const invalid of [Buffer.from([255]), "nul\0text", Buffer.alloc(1024 * 1024 + 1, 97)]) {
    const result = checkFile(invalid, "--roundtrip");
    assert.equal(result.status, 2);
    assert.doesNotMatch(result.output, /PASS/);
  }
});

test("respects nested YAML, BOM, Unicode, duplicate text, CRLF and no final newline", () => {
  const text =
    "\ufeff---\r\nagent:\r\n  mode: confidential\r\n---\r\n\r\n# 📝\r\n\r\nПлан e\u0301\r\n\r\nПлан e\u0301";
  const result = checkFile(text, "10");
  assert.equal(result.status, 0);
  assert.match(result.output, /line 10\nPASS reopen/);
  assert.equal(checkFile("\ufeffconfidential", "1").status, 0);
});

test("reports an unexpected escape only when editing the paragraph with the wiki embed", () => {
  const text = "confidential\n\nNext ![[map]]\n";
  assert.equal(checkFile(text).status, 0);
  const result = checkFile(text, "3");
  assert.equal(result.status, 1);
  assert.match(
    result.output,
    /REVIEW one insertion on line 3 first unexpected difference at byte 30 on line 3/,
  );
  assert.doesNotMatch(result.output, /PASS reopen/);
});

test("does not substitute a different paragraph when the requested line is ineligible", () => {
  const text = "# confidential\n\nPlain text\n";
  for (const line of ["1", "2", "7"]) {
    const result = checkFile(text, line);
    assert.equal(result.status, 2);
    assert.match(result.output, /SKIP edit/);
  }
  assert.equal(checkFile("* confidential\n").status, 2);
  assert.equal(checkFile("a\nb\n").status, 2);
});

test("rejects malformed, binary, oversized and missing inputs without echoing paths", () => {
  for (const input of [Buffer.from([255]), "nul\0text", Buffer.alloc(1024 * 1024 + 1, 97)]) {
    assert.equal(checkFile(input).status, 2);
  }
  for (const line of ["0", "-1", "9.5", "1e2"])
    assert.equal(checkFile("confidential", line).status, 2);
  assert.equal(run("private-note.md/missing-file.md").status, 2);
  assert.equal(run(tmpdir()).status, 2);
});

test("suggests the exact line of a formatted paragraph, then checks it only by request", () => {
  const text =
    "\ufeff# Title\r\n\r\nCheck [the plan](./plan.md) for **confidential** notes.\r\n\r\n* Draft\r\n";
  const first = checkFile(text);
  assert.equal(first.status, 2);
  assert.match(first.output, /SKIP edit\..*line 3/);
  assert.doesNotMatch(first.output, /insertion|plan\.md/);
  verified(checkFile(text, "3"), "one insertion on line 3");
  assert.equal(checkFile(text, "1").status, 2);
});

test("keeps the plain default and checks formatting on an explicit line", () => {
  const text = "Keep __confidential__\n\nPlain sentence.\n";
  verified(checkFile(text), "one insertion on line 3");
  verified(checkFile(text, "1"), "one insertion on line 1");
  const retry = checkFile(withReference(text), "1");
  assert.equal(retry.status, 1);
  assert.match(retry.output, /REVIEW one insertion on line 1 first unexpected difference at byte 15 on line 1/);
  assert.doesNotMatch(retry.output, /guide|PASS reopen/);
});

test("does not offer or edit text inside markup, a list, a fence or a multiline paragraph", () => {
  for (const text of [
    "**confidential** first.\n",
    "* See [confidential](https://example.com)\n",
    "\x60\x60\x60\nSee **confidential**\n\x60\x60\x60\n",
    "See **confidential**\nsecond line\n",
  ]) {
    const first = checkFile(text);
    assert.equal(first.status, 2);
    assert.doesNotMatch(first.output, /line [0-9]/);
    assert.equal(checkFile(text, "1").status, 2);
  }
});

test("keeps a visible indentation warning instead of passing a later paragraph", () => {
  for (const text of ["  confidential\n\nSecond.\n", "\ufeff   confidential\r\n"]) {
    for (const result of [checkFile(text), checkFile(text, "1")]) {
      assert.equal(result.status, 1);
      assert.match(result.output, /REVIEW one insertion on line 1/);
      assert.doesNotMatch(result.output, /PASS reopen/);
    }
  }
  assert.equal(checkFile("    confidential\n", "1").status, 2);
});

function replay(before, after, ...options) {
  const dir = mkdtempSync(join(tmpdir(), "plan-check-"));
  const file = join(dir, "private-note.md");
  const expected = join(dir, "confidential draft.md");
  try {
    writeFileSync(file, before);
    writeFileSync(expected, after);
    const result = run(file, "--expect", expected, ...options);
    assert.deepEqual(readFileSync(file), Buffer.from(before));
    assert.deepEqual(readFileSync(expected), Buffer.from(after));
    assert.deepEqual(readdirSync(dir).sort(), ["confidential draft.md", "private-note.md"]);
    return result;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("replays the requested Friday edit beside a link, leaving the other Friday intact", () => {
  const title = "\ufeff---\r\ncode: 0042\r\n---\r\n\r\nShip Friday.\r\n\r\n";
  const plan = title + "Ship Friday. Read [this](./confidential.md).\r\n\r\n- [ ] Check **0042**";
  verified(replay(plan, plan.replace("Friday. Read", "Monday. Read")), "your edit on line 7");
});

test("supports a replacement, insertion or removal in the first plain run", () => {
  for (const [before, after] of [
    ["👩‍💻 План 🐲.", "👩‍💻 План 🐶."],
    ["Cafe\u0301", "Cafe\u0300"],
    ["confidential", "New confidential"],
    ["Ship today.", "Ship."],
    ["Ship", "Ship now"],
  ]) {
    verified(replay(before, after), "your edit on line 1");
  }
});

test("reports extra source changes made by the installed Markdown writer", () => {
  const plain = "Ship Friday. __confidential__";
  verified(replay(plain, plain.replace("Friday", "Monday")), "your edit on line 1");
  for (const before of [withReference(plain), "Ship Friday. ![[map]]", "  Ship Friday."]) {
    const result = replay(before, before.replace("Friday", "Monday"));
    assert.equal(result.status, 1);
    assert.match(result.output, /REVIEW your edit on line 1 first unexpected difference at byte/);
    assert.doesNotMatch(result.output, /PASS reopen/);
  }
});

test("replays one plain segment in a wrapped paragraph without moving a line break", () => {
  for (const [before, after, line] of [
    ["A\nB", "A\nC", 2],
    ["Read the plan\nand keep the link.", "Review the plan\nand keep the link.", 1],
    ["Check [docs](./d)\nrun tests.\nSend.", "Check [docs](./d)\nrerun tests.\nSend.", 2],
    ["Ship  \nFriday", "Ship  \nMonday", 2],
    ["Repeat.\r\nRepeat.\nRepeat.", "Repeat.\r\nEdit.\nRepeat.", 2],
    ["See **Sam**.\nNow ask [Bob](./id).", "See **Sam**.\nNow tell [Bob](./id).", 2],
    ["Plan\nCheck it.", "Plan\nCheck it again.", 2],
  ]) {
    const result = replay(before, after);
    verified(result, "your edit on line " + line);
  }
});

test("keeps BOM, YAML, CRLF and graphemes when a later line changes", () => {
  const before = "\ufeff---\r\nid: 0042\r\n---\r\n\r\nconfidential 👩‍💻\r\nПлан 🐲 Cafe\u0301.";
  for (const draft of [before.replace("🐲", "🐶"), before.replace("\u0301", "\u0300"),
    before.replace("План", "Задача")]) {
    const result = replay(before, draft, "--summary");
    verified(result, "paragraph wording", true);
  }
});

test("reports a rewrite of a different line in the same paragraph", () => {
  const plain = "Do __this__ first.\nShip Friday.\nKeep this.";
  verified(replay(plain, plain.replace("Friday", "Monday"), "--summary"), "paragraph wording", true);
  const original = withReference(plain);
  const result = replay(original, original.replace("Friday", "Monday"), "--summary");
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /REVIEW paragraph wording first unexpected difference on another line/);
  assert.doesNotMatch(result.output, /Friday|Monday|PASS reopen|\d/);
});

test("declines markup, changed breaks and ambiguous edits in wrapped paragraphs", () => {
  for (const [before, after] of [
    ["A\nB", "C\nD"],
    ["A\nB", "A\r\nC"],
    ["A\nB", "A C"],
    ["A\nB", "A\n**C**"],
    ["A\n**B**", "A\n**C**"],
    ["A\n[B](./d)", "A\n[C](./d)"],
    ["A\n[B](./d)", "A\n[B](./e)"],
    ["A\n`B`", "A\n`C`"],
    ["A\nB\nC", "A\nB C"],
    ["A\nB\nC", "A\n# B\nC"],
    ["A\nB\nC", "A\nB  \nC"],
    ["> A\n> B", "> A\n> C"],
    ["- A\n  B", "- A\n  C"],
  ]) {
    const result = replay(before, after);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /SKIP edit/);
    assert.doesNotMatch(result.output, /PASS your edit|PASS reopen/);
  }
});

test("declines identical files or a change outside one eligible run", () => {
  for (const [before, after] of [
    ["Plain.", "Plain."],
    ["Original.\n\nTwo.", "First.\n\nSecond."],
    ["---\na: 1\n---\n\nOK", "---\na: 2\n---\n\nOK"],
    ["# confidential", "# Other"],
    ["- [ ] Review", "- [x] Reviewed"],
    ["Ship [Friday](./a)", "Ship [Friday](./b)"],
    ["Ship Friday.", "Ship **Monday**."],
    ["Ship Friday.\n", "Ship Monday.\r\n"],
    ["Ship", "\ufeffShip now"],
    ["Ship", "Ship\n\nMore"],
  ]) {
    const result = replay(before, after);
    assert.equal(result.status, 2);
    assert.match(result.output, /SKIP edit/);
    assert.doesNotMatch(result.output, /PASS your edit|PASS reopen/);
  }
});

test("identifies which --expect path is missing without disclosing either file", () => {
  const absent = "private-note/secret plan.md";
  const sample = "samples/PLAN.md";
  for (const [file, copy, hint] of [
    [absent, sample, /Original file not found\..*before --expect/],
    [sample, absent, /Edited copy not found\..*after --expect/],
    [absent, absent, /Original file not found\..*before --expect/],
  ]) {
    const short = run(file, "--expect", copy, "--summary");
    assert.equal(short.status, 2);
    assert.match(short.output, hint);
    assert.match(short.output, /current folder.*[Qq]uote paths with spaces/);
    assert.doesNotMatch(short.output, /secret|\.md|[0-9/\\]|https?:|PASS|--help/);
    const local = run(file, "--expect", copy);
    assert.equal(local.status, 2);
    assert.match(local.output, hint);
    assert.match(local.output, /node scripts\/check-plan\.mjs samples\/PLAN\.md --expect samples\/EDITED\.md/);
    assert.doesNotMatch(local.output, /secret|https?:|PASS/);
  }
  const retry = run("samples/PLAN.md", "--expect", "samples/EDITED.md", "--summary");
  assert.equal(retry.status, 0);
  assert.match(retry.output, /PASS paragraph wording\nPASS reopen and save again/);
});

test("validates the second file and rejects ambiguous arguments without exposing paths", () => {
  for (const draft of [Buffer.from([255]), "nul\0text", Buffer.alloc(1024 * 1024 + 1, 97)]) {
    assert.equal(replay("confidential", draft).status, 2);
  }
  for (const args of [["--expect"], ["--expect", "confidential.md"], ["3", "confidential.md"]]) {
    assert.equal(checkFile("Plain.", ...args).status, 2);
  }
});

test("helps distinguish identical copies from a save without edits", () => {
  const result = replay("confidential", "confidential");
  assert.equal(result.status, 2);
  assert.match(result.output, /SKIP edit\. .*identical.*--roundtrip/);
  assert.doesNotMatch(result.output, /PASS reopen/);
});

test("identifies copy formatting changes without accepting a normalized diff", () => {
  const original = "---\r\ncode: 0042\r\n---\r\n\r\nShip Friday.\r\n\r\n- [ ] confidential\r\n";
  const edited = original.replace("Friday", "Monday");
  for (const [before, after, hint] of [
    [original, edited.replaceAll("\r\n", "\n"), /line endings.*was CRLF/],
    [original.replace("\r\n", "\n"), edited, /line endings.*was LF/],
    [original.replaceAll("\r\n", "\r"), edited, /line endings.*was CR\./],
    [original, edited.slice(0, -2), /missing final newline/],
    [original.slice(0, -2), edited, /extra final newline/],
    [original, "\ufeff" + edited, /without BOM/],
    ["\ufeff" + original, edited, /with BOM/],
  ]) {
    const result = replay(before, after);
    assert.equal(result.status, 2);
    assert.match(result.output, hint);
    assert.doesNotMatch(result.output, /Friday|Monday|0042|PASS your edit|PASS reopen/);
  }
  assert.equal(replay(original, edited).status, 0);
});

test("separates changed lines, a changed line count and ineligible Markdown", () => {
  const original = "Ship Friday.\n\n- [ ] confidential";
  const edited = original.replace("Friday", "Monday");
  for (const [after, hint] of [
    [edited.replace("[ ]", "[x]"), /multiple lines/],
    [edited + "\n- [ ] More", /line count/],
    [original.replace("[ ]", "[x]").replace("confidential", "revision"), /one plain word in a single-line top-level item/],
    ["Ship **Monday**.\n\n- [ ] confidential", /one plain word in a single-line top-level item/],
  ]) {
    const result = replay(original, after);
    assert.equal(result.status, 2);
    assert.match(result.output, hint);
    assert.doesNotMatch(result.output, /Friday|Monday|PASS your edit|PASS reopen/);
  }
});

test("replays only the chosen list item below front matter and repeated labels", () => {
  const who = "<@11111111-1111-4111-8111-111111111111>";
  const item = "Ask **Sam** " + who + " in [this room](./confidential).";
  for (const [first, second] of [["- ", "- "], ["* ", "* "], ["1. ", "2. "], ["- [ ] ", "- [x] "]]) {
    const header = "\ufeff---\r\ncode: 0042\r\n---\r\n\r\n" + first + item + "\r\n" + second;
    const source = header + item + "\r\n";
    const copy = header + item.replace("Ask", "Tell") + "\r\n";
    const result = replay(source, copy);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /PASS your edit on line 6\nPASS reopen/);
    assert.doesNotMatch(result.output, /Sam|11111111/);
  }
});

test("replays plain list text after a link or code without moving a repeated label", () => {
  for (const [first, second] of [["- ", "- "], ["1. ", "2. "], ["- [ ] ", "- [x] "]]) {
    const row = "[Friday](./confidential) after `npm test` on Friday.\r\n";
    const prefix = "\ufeff---\r\nid: 0042\r\n---\r\n\r\n" + first + row + second;
    const result = replay(prefix + row, prefix + row.replace("on Friday.", "on Monday."));
    verified(result, "your edit on line 6");
  }
});

test("uses UTF-16 offsets after a mark in a list and keeps summaries private", () => {
  for (const [before, after] of [
    ["- Read [plan](./plan.md) on Friday.", "- Read [plan](./plan.md) on Monday."],
    ["- [👩‍💻](./confidential) План Cafe\u0301 🐲.", "- [👩‍💻](./confidential) План Cafe\u0301 🐶."],
    ["- `npm test` before merging.", "- `npm test` after merging."],
    ["- Read [a](./a) on Friday with **Sam**.", "- Read [a](./a) on Monday with **Sam**."],
    ["- **План** Cafe\u0301.", "- **План** Cafe\u0300."],
  ]) {
    const result = replay(before, after, "--summary");
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /PASS list item wording\nPASS reopen and save again/);
    assert.doesNotMatch(result.output, /confidential|Friday|План|merging|line \d/);
  }
});

test("rejects list changes inside a mark or across two plain runs", () => {
  const source = "- Read [the guide](./guide) on Friday after `npm test`.\n";
  for (const draft of [
    source.replace("the guide", "a guide"),
    source.replace("./guide", "./plan"),
    source.replace("npm test", "npm run dev"),
    source.replace("Read", "Check").replace("Friday", "Monday"),
    source.replace("Friday", "**Monday**"),
    source.replace("Friday", "Monday").replace("npm test", "npm ci"),
  ]) {
    const result = replay(source, draft);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /SKIP edit/);
    assert.doesNotMatch(result.output, /PASS your edit|PASS reopen/);
  }
});

test("supports a task label with Unicode, including an insertion at the line end", () => {
  const source = "# Tasks\n\n- [ ] Проверить 🐲 Cafe\u0301\n- [x] Done";
  for (const [from, to] of [["Проверить", "Обновить"], ["🐲", "🐶"], ["e\u0301", "e\u0300"], ["Done", "Done today"]]) {
    const result = replay(source, source.replace(from, to));
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /PASS your edit on line [34]\nPASS reopen/);
  }
  assert.equal(checkFile(source).status, 2);
  assert.equal(checkFile(source, "3").status, 2);
});

test("preserves bold beside a mention and reports a list rewrite with a reference", () => {
  const plain = "- Ask __Sam__ <@11111111-1111-4111-8111-111111111111>\n- Next";
  verified(replay(plain, plain.replace("Ask", "Tell")), "your edit on line 1");
  const before = withReference(plain);
  const result = replay(before, before.replace("Ask", "Tell"));
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /REVIEW your edit on line 1 first unexpected difference at byte 8 on line 1/);
  assert.doesNotMatch(result.output, /11111111|Sam|PASS reopen/);
});

test("replays one checkbox change in either direction at the selected source row", () => {
  for (const [before, after, line] of [
    ["- [ ] Cut the release note\n", "- [x] Cut the release note\n", 1],
    ["- [x] Ask", "- [ ] Ask", 1],
    ["Ship Friday.\n\n- [ ] confidential", "Ship Friday.\n\n- [x] confidential", 3],
    ["* [X] Read\n", "* [ ] Read\n", 1],
  ]) {
    const result = replay(before, after);
    verified(result, "your edit on line " + line);
  }
  const head = "\ufeff---\r\nid: 0042\r\n---\r\n\r\n";
  const label = " **План** 👩‍💻 Cafe\u0301 [guide](./confidential.md)";
  const base = head + "- [ ]" + label + "\r\n";
  const result = replay(base + "- [ ]" + label, base + "- [x]" + label);
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /PASS your edit on line 6\nPASS reopen/);
  assert.doesNotMatch(result.output, /План|0042|guide/);
});

test("reviews incidental writer changes even when the checkbox itself is correct", () => {
  const plain = "- [ ] __confidential__\n";
  verified(replay(plain, plain.replace("[ ]", "[x]")), "your edit on line 1");
  const before = withReference(plain);
  const result = replay(before, before.replace("[ ]", "[x]"));
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /REVIEW your edit on line 1 first unexpected difference at byte 7/);
  assert.doesNotMatch(result.output, /PASS reopen/);
});

test("declines imitation markers, nested rows and extra changes in a checkbox replay", () => {
  for (const source of [
    "~~~md\n- [ ] Task\n~~~", "- Parent\n  - [ ] Task", "- [ ] Task\n  - Child",
    "- [ ] Task\n  continued", "> - [ ] Task", "    - [ ] Task", "- [ ] A\n- [ ] B",
  ]) {
    const result = replay(source, source.replaceAll("[ ]", "[x]"));
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /SKIP edit/);
    assert.doesNotMatch(result.output, /PASS your edit|PASS reopen/);
  }
});

test("does not mistake list structure, nested items or formatting for plain text", () => {
  for (const [before, after] of [
    ["- Ask", "* Ask"],
    ["1. Ask", "2. Ask"],
    ["- [x] Ask", "- [X] Ask"],
    ["- [x] Ask", "- [ ] Ask\n"],
    ["- [ ] Ask [Sam](./a)", "- [x] Ask [Sam](./b)"],
    ["- Ask", "- [ ] Ask"],
    ["- Ask", "-  Ask"],
    ["- Ask **Sam**", "- Ask **Sara**"],
    ["- **Ask**", "- **Tell**"],
    ["- Ask [here](./a)", "- Ask [here](./b)"],
    ["- Ask\n  - Child", "- Tell\n  - Child"],
    ["- Ask\n  - Child", "- Ask\n  - New"],
    ["- Ask\n  again", "- Tell\n  again"],
    ["- Ask\n- Ask", "- Tell\n- Tell"],
    ["- Ask\n- Ask", "- Tell\r\n- Ask"],
  ]) {
    const result = replay(before, after);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /SKIP edit/);
    assert.doesNotMatch(result.output, /PASS your edit|PASS reopen/);
  }
});

test("offers the two-copy check for a list without suggesting a paragraph number", () => {
  for (const [marker, next] of [["- ", "- "], ["1. ", "2. "], ["- [ ] ", "- [x] "]]) {
    const source = [
      "\ufeff---", "id: 0042", "start: 16:30", "---", "", "# Tasks", "",
      marker + "**confidential**", next + "Read 🐲 [the guide](./private-note.md)",
    ].join("\r\n");
    const first = checkFile(source);
    assert.equal(first.status, 2);
    assert.match(first.output, /SKIP edit\..*--roundtrip/);
    assert.match(first.output, /node scripts\/check-plan\.mjs \.\.\/PLAN\.md --expect \.\.\/EDITED\.md/);
    assert.doesNotMatch(first.output, /line [0-9]|Read|0042|16:30|🐲|PASS reopen/);
    const retry = replay(source, source.replace("Read", "Check"));
    assert.equal(retry.status, 0, retry.output);
    assert.match(retry.output, /PASS your edit on line 9\nPASS reopen/);
  }
});

test("suggests a two-copy check when a list begins with a link or code", () => {
  for (const text of ["- [Guide](./confidential) on Friday.", "1. `npm test` on Friday."]) {
    for (const flags of [[], ["--summary"]]) {
      const hint = checkFile(text, ...flags);
      assert.equal(hint.status, 2, hint.output);
      assert.match(hint.output, /--expect/);
      assert.doesNotMatch(hint.output, /Guide|confidential|Friday|npm test/);
    }
  }
  for (const text of ["- [Guide](./confidential)", "- `npm test`", "- **Guide**"]) {
    const hint = checkFile(text);
    assert.equal(hint.status, 2, hint.output);
    assert.doesNotMatch(hint.output, /--expect/);
  }
});

test("offers the checkbox check even if a task label starts with formatting", () => {
  const result = checkFile("- [ ] **confidential**");
  assert.equal(result.status, 2);
  assert.match(result.output, /checkbox/);
  assert.match(result.output, /--expect/);
});

test("keeps a requested line, a paragraph suggestion or an unsupported list out of the list hint", () => {
  for (const [source, ...args] of [
    ["# Tasks\n\n- Read", "1"],
    ["# Tasks\n\n- Read", "3"],
    ["See [the guide](./guide.md)\n\n- Read"],
    ["- Ask\n  - Child"],
    ["- Ask\n  again"],
    ["# Tasks\n\n```\n- Read\n```"],
  ]) {
    const result = checkFile(source, ...args);
    assert.equal(result.status, 2);
    assert.doesNotMatch(result.output, /--expect|PASS reopen/);
  }
});

test("identifies a read-only list only when the requested edit is inside it", () => {
  for (const eol of ["\n", "\r\n"]) {
    for (const rows of [["- [ ] confidential", "- Other"], ["- Other", "- [ ] confidential"]]) {
      const before = "\ufeff" + rows.join(eol) + eol + eol + "Ship Friday.";
      const after = before.replace("[ ]", "[x]");
      for (const flags of [[], ["--summary"]]) {
        const result = replay(before, after, ...flags);
        assert.equal(result.status, 2, result.output);
        assert.match(result.output, /SKIP edit.*list.*read-only.*--roundtrip/);
        assert.doesNotMatch(result.output, /Other|Ship|Friday|PASS reopen|toggle one/);
      }
      const unrelated = replay(before, before.replace("Friday", "**Friday**"));
      assert.doesNotMatch(unrelated.output, /read-only/);
      assert.equal(replay(before, before.replace("Friday", "Monday")).status, 0);
      assert.equal(checkFile(before, "--roundtrip").status, 0);
    }
  }
});

test("offers a local summary without asserting who used the file or printing any location", () => {
  const before = "---\nsecret: 0042\n---\n\n- [ ] confidential 🐈\n";
  for (const [after, name] of [
    [before.replace("[ ]", "[x]"), "checkbox toggle"],
    [before.replace("confidential", "new text"), "list item wording"],
  ]) {
    verified(replay(before, after, "--summary"), name, true);
  }
  assert.match(replay("First.", "Second.", "--summary").output, /PASS paragraph wording/);
  assert.match(run("--help").output, /--summary/);
});

test("a summary separates an unexpected change next to the edit from one on another line", () => {
  for (const [plain, line, location] of [
    ["- [ ] __confidential__\n", 1, "the same line"],
    ["- [ ] Important\n- [X] Done\n", 2, "another line"],
  ]) {
    const toggle = (text) => replay(text, text.replace("[ ]", "[x]"), "--summary");
    verified(toggle(plain), "checkbox toggle", true);
    assert.deepEqual(toggle(withReference(plain, line)), {
      status: 1, output: "GoTipe Markdown [sample / own file]\nPASS open and save\n" +
        "REVIEW checkbox toggle first unexpected difference on " + location + "\n",
    });
  }
  const skipped = replay("confidential", "confidential", "--summary");
  assert.equal(skipped.status, 2);
  assert.match(skipped.output, /SKIP edit.*identical/);
  assert.doesNotMatch(skipped.output, /PASS reopen|\d|https?:/);
});

test("summarizes an insertion separately from two unchanged saves on one file", () => {
  const header = "\ufeff---\r\nid: 0042\r\n---\r\n\r\n";
  const first = "GoTipe Markdown [sample / own file]\nPASS open and save\n";
  const last = "PASS reopen and save again\n";
  const plain = header + "План e\u0301 📝 confidential";
  const formatted = header + "Read [the plan](./confidential.md).";
  for (const result of [checkFile(plain, "--summary"), checkFile(formatted, "5", "--summary")]) {
    verified(result, "paragraph insertion (one file)", true);
  }
  assert.deepEqual(checkFile(formatted, "--roundtrip", "--summary"), {
    status: 0,
    output: first + last,
  });
});

test("omits suggested lines, file positions and text from skipped and failed insertion summaries", () => {
  const formatted = "# confidential\n\nRead [the plan](./confidential.md).";
  for (const result of [
    checkFile(formatted, "--summary"),
    checkFile(formatted, "1", "--summary"),
    checkFile("- [ ] confidential", "--summary"),
  ]) {
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /PASS open and save\nSKIP edit/);
    assert.doesNotMatch(result.output, /\d|Read|PASS reopen|PASS paragraph|https?:/);
  }
  for (const result of [
    checkFile("  confidential\r\n\r\nA plain line.", "--summary"),
    checkFile("confidential\n\nNext ![[map]]", "3", "--summary"),
  ]) {
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, /REVIEW paragraph insertion \(one file\).*unexpected difference/);
    assert.doesNotMatch(result.output, /\d|Next|PASS reopen|https?:/);
  }
});

test("rejects malformed summary requests before reading the file", () => {
  for (const args of [
    ["--summary"], ["--roundtrip", "--summary"], ["--expect", "--summary"],
    ["private-note.md", "--expect", "--summary"], ["private-note.md", "--toggle", "--summary"],
    ["private-note.md", "--summary", "1"], ["private-note.md", "--summary", "--summary"],
    ["private-note.md", "1", "--summary", "--summary"],
    ["private-note.md", "--roundtrip", "--summary", "--summary"],
    ["private-note.md", "--expect", "foo", "--summary", "--summary"],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 2);
    assert.match(result.output, /Usage/);
    assert.doesNotMatch(result.output, /File not found|PASS|GoTipe Markdown/);
  }
});

test("toggles one selected checkbox without a second file, in both directions", () => {
  const header = "\ufeff---\r\nid: 0042\r\n---\r\n\r\n";
  const label = " **План** 👩‍💻 Cafe\u0301 [guide](./confidential.md)";
  const repeated = header + "- [ ]" + label + "\r\n- [ ]" + label;
  for (const [source, line] of [[repeated, "6"], ["- [x] Read\n", "1"], ["* [X] Read", "1"]]) {
    const result = checkFile(source, "--toggle", line);
    verified(result, "checkbox toggle on line " + line);
    const summary = checkFile(source, "--toggle", line, "--summary");
    assert.equal(summary.status, 0, summary.output);
    assert.match(summary.output, /PASS checkbox toggle \(one file\)\nPASS reopen/);
    assert.doesNotMatch(summary.output, /\d|План|guide/);
  }
  assert.match(run("--help").output, /--toggle/);
});

test("never substitutes another task or text for a requested toggle", () => {
  for (const [source, line] of [
    ["~~~md\n- [ ] Task\n~~~", "2"], ["- Parent\n  - [ ] Task", "2"],
    ["- [ ] Task\n  continued", "1"], ["- [ ] Task\n- Plain", "1"],
    ["- [ ] A\n\n- [ ] B", "2"], ["- [ ] A", "2"], ["Text [ ] confidential", "1"],
  ]) {
    const result = checkFile(source, "--toggle", line, "--summary");
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /SKIP edit/);
    assert.doesNotMatch(result.output, /PASS checkbox|PASS reopen|\d/);
  }
});

test("surfaces changed markup and rejects invalid toggle arguments before file access", () => {
  const source = "- [ ] __confidential__\n";
  verified(checkFile(source, "--toggle", "1"), "checkbox toggle on line 1");
  const result = checkFile(withReference(source), "--toggle", "1");
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /REVIEW checkbox toggle on line 1 .*byte 7/);
  for (const extra of [[], ["0"], ["-1"], ["1.5"], ["1e2"], ["9007199254740992"], ["1", "x"]]) {
    const invalid = run("private-note.md", "--toggle", ...extra);
    assert.equal(invalid.status, 2);
    assert.match(invalid.output, /Usage:.*--toggle/);
  }
});

test("the four lines from the React guide work directly from the extracted download", () => {
  const samples = fileURLToPath(new URL("../samples/", import.meta.url));
  const file = join(samples, "CHECKLIST.md");
  const before = readFileSync(file, "utf8");
  assert.equal(before, "Ship Friday.\n\n- [ ] Read the [guide](./guide.md)\n- [ ] Check **0042**\n");
  assert.ok(readFileSync(join(samples, "guide.md"), "utf8").includes("CHECKLIST.md"));
  assert.match(run("--help").output, /^node scripts\/check-plan\.mjs samples\/CHECKLIST\.md --toggle 4$/m);
  const result = run(file, "--toggle", "4");
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /PASS checkbox toggle on line 4\nPASS reopen and save again/);
  assert.equal(readFileSync(file, "utf8"), before);
});

test("a missed checkbox points to actual task lines without changing a different task", () => {
  const source = [
    "\ufeff---", "id: 0042", "---", "", "~~~md", "- [ ] in code", "~~~", "",
    "- plain", "", "# Tasks", "", "- [ ] **confidential** 👩‍💻", "- [x] **confidential** 👩‍💻",
  ].join("\r\n");
  for (const n of ["4", "6", "99"]) {
    const local = checkFile(source, "--toggle", n);
    assert.equal(local.status, 2, local.output);
    assert.match(local.output, /Check task lines 13, 14\./);
    assert.doesNotMatch(local.output, /PASS checkbox|PASS reopen|👩|0042|plain|in code/);
    const short = checkFile(source, "--toggle", n, "--summary");
    assert.equal(short.status, 2);
    assert.match(short.output, /Run locally without --summary to see nearby checkbox line numbers\./);
    assert.doesNotMatch(short.output, /\d|task lines|confidential|👩|\.md|https?:|PASS checkbox|PASS reopen/);
  }
  assert.equal(checkFile(source, "--toggle", "13").status, 0);
});

test("local hints use a bounded list and exclude unsupported rows", () => {
  for (const doc of [
    "> - [ ] quoted", "- [ ] mixed\n- plain", "- parent\n  - [ ] nested",
    "- [ ] task\n  continued", "    - [ ] indented", "```\n- [x] example\n```",
  ]) {
    const result = checkFile(doc, "--toggle", "9");
    assert.equal(result.status, 2);
    assert.doesNotMatch(result.output, /Check task line|--toggle [0-9]/);
  }
  const first = checkFile("- [ ] confidential\n", "--toggle", "4");
  assert.equal(first.status, 2);
  assert.match(first.output, /Check task line 1\./);
  assert.doesNotMatch(first.output, /PASS checkbox|PASS reopen/);
  const many = checkFile("- [ ] confidential\n".repeat(12), "--toggle", "42");
  assert.match(many.output, /Check task lines 1, 2, 3, 4, 5\./);
});

test("a missed toggle on a plain list offers a possible wording check instead", () => {
  const plan = "# Ship\n\n- Review header\n- Stage confidential\n";
  for (const flags of [[], ["--summary"]]) {
    const tried = checkFile(plan, "--toggle", "4", ...flags);
    assert.equal(tried.status, 2, tried.output);
    assert.match(tried.output, /SKIP edit\. No eligible checkbox.*--roundtrip.*--expect/);
    assert.doesNotMatch(tried.output, /Check task|Choose the line|PASS reopen|Review header|Stage|\d/);
  }
  assert.equal(checkFile(plan, "--roundtrip").status, 0);
  assert.equal(replay(plan, plan.replace("Stage", "Publish"), "--summary").status, 0);
  const prose = checkFile("Read the [guide](./guide.md)", "--toggle", "1", "--summary");
  assert.match(prose.output, /No eligible checkbox.*--expect/);
  assert.doesNotMatch(prose.output, /\d|guide/);
});

test("a missed toggle does not suggest editing unsupported content", () => {
  for (const text of [
    "# No tasks", "- parent\n  - [ ] confidential", "~~~\n- [ ] confidential\n~~~",
    "> - [x] confidential", "- [ ] confidential\n  more", "**confidential**",
  ]) {
    const tried = checkFile(text, "--toggle", "2", "--summary");
    assert.equal(tried.status, 2, tried.output);
    assert.match(tried.output, /SKIP edit\. No eligible checkbox.*--roundtrip/);
    assert.doesNotMatch(tried.output, /--expect|Check task|without --summary|PASS checkbox|PASS reopen|\d/);
    assert.equal(checkFile(text, "--roundtrip").status, 0);
  }
});

test("local hints use the nearest eligible tasks in file order across sections", () => {
  const rows = [
    "# Ship", "", ...Array(20).fill("- [ ] confidential"), "", "## Release", "",
    "- [ ] Publish", "- [ ] Deploy",
  ];
  for (const ending of ["\n", "\r\n"]) {
    const plan = "\ufeff" + rows.join(ending);
    const tried = checkFile(plan, "--toggle", "25");
    assert.equal(tried.status, 2, tried.output);
    assert.match(tried.output, /Check task lines 20, 21, 22, 26, 27\./);
    assert.doesNotMatch(tried.output, /PASS checkbox|PASS reopen|Publish|Deploy/);
    const hidden = checkFile(plan, "--toggle", "25", "--summary");
    assert.equal(hidden.status, 2);
    assert.doesNotMatch(hidden.output, /\d|Check task|No eligible|Publish|Deploy/);
    assert.equal(checkFile(plan, "--toggle", "26").status, 0);
  }
});

test("when two tasks are equally close the earlier line comes first", () => {
  const text = "- [ ] a\n- [ ] b\n- [ ] c\n\n- [ ] d\n- [ ] e\n- [ ] f";
  const tried = checkFile(text, "--toggle", "4");
  assert.equal(tried.status, 2, tried.output);
  assert.match(tried.output, /Check task lines 1, 2, 3, 5, 6\./);
});

test("a read-only list and a separate valid task give distinct advice", () => {
  const plan = "- [ ] confidential\n- Plain\n\n## Release\n\n- [x] Deploy";
  const missed = checkFile(plan, "--toggle", "1");
  assert.equal(missed.status, 2, missed.output);
  assert.match(missed.output, /list is read-only.*Check task line 6\./);
  assert.doesNotMatch(missed.output, /PASS checkbox|PASS reopen/);
  const summary = checkFile(plan, "--toggle", "1", "--summary");
  assert.equal(summary.status, 2);
  assert.match(summary.output, /read-only/);
  assert.doesNotMatch(summary.output, /\d|Deploy|Check task|No eligible/);
  assert.equal(checkFile(plan, "--toggle", "6").status, 0);
});

test("keeps an unchanged bold link and explains a fallback rewrite without quoting the file", () => {
  for (const eol of ["\n", "\r\n"]) {
    const plain = "See 🧭 **[план 🧭](./confidential.md?day=1)**." + eol + "Ship Friday.";
    const edit = plain.replace("Friday", "Monday");
    verified(replay(plain, edit), "your edit on line 2");
    verified(replay(plain, edit, "--summary"), "paragraph wording", true);
    const before = withReference(plain);
    const after = before.replace("Friday", "Monday");
    const result = replay(before, after);
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, /REVIEW your edit on line 2 first unexpected difference at byte 10 on line 1/);
    assert.match(result.output, /bold markers moved inside a link label/);
    assert.doesNotMatch(result.output, /план|🧭|day=|PASS reopen|Friday|Monday/);
    assert.deepEqual(replay(before, after, "--summary"), {
      status: 1,
      output: "GoTipe Markdown [sample / own file]\nPASS open and save\n" +
        "REVIEW paragraph wording first unexpected difference on another line\n",
    });
  }
});

test("avoids a link hint when the label, destination or first difference does not match", () => {
  for (const markup of [
    "**[a&amp;b](./confidential.md)**",
    "**[guide](./confidential.md?a=1&amp;b=2)**",
    "<strong>confidential</strong> **[guide](./confidential.md)**",
  ]) {
    const before = "See " + markup + ".\nShip Friday.";
    const result = replay(before, before.replace("Friday", "Monday"));
    assert.equal(result.status, 1, result.output);
    assert.doesNotMatch(result.output, /bold markers|guide|a&amp;b|PASS reopen/);
  }
});

test("both saves of the indented sample preserve its CRLF, uppercase marker and private labels", () => {
  const file = fileURLToPath(new URL("../samples/INDENTED.md", import.meta.url));
  const original = Buffer.from("  - [X] Read [[guide]]\r\n  - [ ] Write the summary\r\n");
  assert.deepEqual(readFileSync(file), original);
  const saved = terminal([file, "--roundtrip"]);
  assert.equal(saved.status, 0);
  assert.equal(saved.stdout, "PASS open and save\nPASS reopen and save again\n");
  assert.equal(saved.stderr, "");
  for (const flags of [[], ["--summary"]]) {
    const { status, stdout, stderr } = terminal([file, "--toggle", "2", ...flags]);
    assert.equal(stderr, "");
    const label = flags.length ? "checkbox toggle (one file)" : "checkbox toggle on line 2";
    verified({ status, output: stdout }, label, flags.length > 0);
  }
  assert.deepEqual(readFileSync(file), original);
});

test("a successful toggle checks the current line, even when a different task now occupies it", () => {
  const dir = mkdtempSync(join(tmpdir(), "plan-check-"));
  const file = join(dir, "private-note.md");
  const copy = join(dir, "edited.md");
  const plan = "- [ ] Read the confidential guide\r\n- [ ] Check **0042**\r\n";
  const updated = "# Release\r\n" + plan;
  try {
    for (const text of [plan, updated]) {
      writeFileSync(file, text);
      const result = terminal([file, "--toggle", "2"]);
      checkLinks(result, 0);
      assert.match(result.stdout, /PASS checkbox toggle on line 2/);
      assert.match(result.stderr, /still the task.*--expect/);
      assert.doesNotMatch(result.stderr, /0042|Release|guide/);
      assert.equal(readFileSync(file, "utf8"), text);
    }
    const compare = [file, "--expect", copy];
    writeFileSync(copy, plan.replace("[ ] Check", "[x] Check"));
    assert.equal(run(...compare).status, 2);
    const edited = updated.replace("[ ] Check", "[x] Check");
    writeFileSync(copy, edited);
    const selected = terminal(compare);
    checkLinks(selected, 0);
    assert.match(selected.stdout, /PASS your edit on line 3/);
    assert.doesNotMatch(selected.stderr, /still the task/);
    assert.equal(readFileSync(copy, "utf8"), edited);
    for (const args of [[], ["--summary"]]) {
      const result = run(file, "--toggle", "2", ...args);
      assert.equal(result.status, 0);
      assert.doesNotMatch(result.output, /still the task|--expect|0042|Release|guide/);
    }
    assert.equal(terminal([file, "--toggle", "2", "--summary"]).stderr, "");
    assert.equal(readFileSync(file, "utf8"), updated);
    assert.match(run("--help").output, /current file.*another task/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("uses the changed word after a link with or without a line break", () => {
  for (const [separator, line] of [[" ", 1], ["\n", 2], ["\r\n", 2]]) {
    const before = "Review [the plan](./plan.md) before the meeting" + separator + "on Friday and bring the checklist.";
    const result = replay(before, before.replace("Friday", "Monday"));
    verified(result, "your edit on line " + line);
  }
});

test("maps plain text after formatted content using the editor offset", () => {
  const title = "\ufeff---\r\nid: 0042\r\n---\r\n\r\n";
  for (const [before, after] of [
    ["[the plan](./plan.md) on Friday.", "[the plan](./plan.md) on Monday."],
    ["See **Friday** on Friday.", "See **Friday** on Monday."],
    ["See [a](./a) on Friday and [b](./b).", "See [a](./a) on Monday and [b](./b)."],
    ["Run `npm test` later.", "Run `npm test` again later."],
    ["Read [it](./it) again today.", "Read [it](./it) today."],
    ["План [👩‍💻](./confidential) Cafe\u0301 🐲.", "План [👩‍💻](./confidential) Cafe\u0301 🐶."],
    ["План [👩‍💻](./confidential) Cafe\u0301.", "План [👩‍💻](./confidential) Cafe\u0300."],
  ]) {
    const result = replay(title + before + "\r\n", title + after + "\r\n", "--summary");
    verified(result, "paragraph wording", true);
  }
});

test("declines edits inside marks, across a link or in another block", () => {
  for (const before of [
    "Read [Friday](./plan.md) next.", "Read [plan](./Friday) next.",
    "Read **Friday** next.", "Read `Friday` next.", "Friday [plan](./plan.md) Friday.",
    "See [Friday](./plan.md) on Friday.", "See [plan](./Friday) on Friday.",
    "> Read [plan](./plan.md) on Friday.", "- Parent\n  - Read [plan](./plan.md) on Friday.",
  ]) {
    const result = replay(before, before.replaceAll("Friday", "Monday"), "--summary");
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /SKIP edit/);
    assert.doesNotMatch(result.output, /Friday|Monday|PASS reopen|plan\.md/);
  }
});

test("reports a changed prefix when the requested date follows a link", () => {
  const before = "  Review [the plan](./confidential) on Friday.";
  const result = replay(before, before.replace("Friday", "Monday"));
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /REVIEW your edit on line 1 first unexpected difference at byte 1 on line 1/);
  assert.doesNotMatch(result.output, /Friday|Monday|PASS reopen/);
});

test("explains indentation changes on a sibling or nested task without disclosing either label", () => {
  for (const eol of ["\n", "\r\n"]) {
    const plain = ["\ufeff---", "id: 0042", "---", "", "- [ ] confidential", "    - [ ] Привет 📝 e\u0301"].join(eol);
    verified(checkFile(plain, "--toggle", "6"), "checkbox toggle on line 6");
    verified(replay(plain, plain.replace("[ ] Привет", "[x] Привет"), "--check", "6"), "checkbox checked on line 6");
    const source = withReference(plain, 6);
    const draft = source.replace("[ ] Привет", "[x] Привет");
    for (const result of [checkFile(source, "--toggle", "6"), replay(source, draft, "--check", "6")]) {
      assert.equal(result.status, 1, result.output);
      assert.match(result.output, /on line 6\nThe indentation before a task marker changed\./);
      assert.doesNotMatch(result.output, /bracket|0042|Привет|📝|PASS reopen/);
    }
    const rows = "  - [X] Read [[map]]" + eol + "  - [ ] confidential" + eol;
    verified(checkFile(rows, "--toggle", "2"), "checkbox toggle on line 2");
    verified(checkFile(rows, "--toggle", "2", "--summary"), "checkbox toggle (one file)", true);
    const sibling = withReference(rows);
    assert.match(checkFile(sibling, "--toggle", "2").output,
      /first unexpected difference at byte 1 on line 1\nThe indentation before a task marker changed\./);
    assert.deepEqual(checkFile(sibling, "--toggle", "2", "--summary"), {
      status: 1,
      output: "GoTipe Markdown [sample / own file]\nPASS open and save\n" +
        "REVIEW checkbox toggle (one file) first unexpected difference on another line\n",
    });
  }
});

test("identifies an escaped bracket in the task text using the first differing byte", () => {
  const plain = "- [ ] Привет 📝 e\u0301 [x] confidential";
  verified(checkFile(plain, "--toggle", "1"), "checkbox toggle on line 1");
  verified(checkFile(plain, "--toggle", "1", "--summary"), "checkbox toggle (one file)", true);
  verified(replay(plain, plain.replace("[ ]", "[x]")), "your edit on line 1");
  const source = withReference(plain);
  const draft = source.replace("[ ]", "[x]");
  for (const result of [checkFile(source, "--toggle", "1"), replay(source, draft)]) {
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, /on line 1\nThe saved copy added a backslash before a square bracket\./);
    assert.doesNotMatch(result.output, /indentation|Привет|📝|PASS reopen/);
  }
  assert.doesNotMatch(checkFile(source, "--toggle", "1", "--summary").output, /bracket|backslash|line 1/);
  for (const input of ["- [ ] Read [guide](./guide.md)", "- [X] Top\n- [ ] Act [x]"]) {
    const result = checkFile(input, "--toggle", input.includes("\n") ? "2" : "1");
    assert.doesNotMatch(result.output, /indentation|square bracket/);
  }
});

test("one-word feedback leads back to the original public question only in an interactive terminal", () => {
  const dir = mkdtempSync(join(tmpdir(), "plan-check-"));
  const file = join(dir, "private-note.md");
  const draft = join(dir, "private-note-edit.md");
  const saved = join(dir, "private-note-saved.md");
  const word = "https://bsky.app/profile/veniameen.bsky.social/post/3n5p3hp744s2t";
  try {
    writeFileSync(file, "A confidential plan.\n");
    writeFileSync(draft, "A confidential draft.\n");
    writeFileSync(saved, "A confidential plan.\n");
    const flags = [file, "--expect", draft, "--one-word"];
    for (const [args, status] of [[flags, 0], [[...flags, "--saved", saved], 1]]) {
      const result = terminal(args);
      assert.equal(result.status, status);
      assert.deepEqual(result.stderr.match(/https?:\/\/\S+/g), [helpLinks[0], word]);
      assert.match(result.stderr, /optional.*public.*GitHub.*Bluesky.*sign.in/i);
      assert.match(result.stderr, /omit.*paths.*private.*credentials/i);
      assert.doesNotMatch(result.stdout, /https?:/);
      for (const quiet of [terminal([...args, "--summary"]), terminal(args, true, false), terminal(args, false, true)]) {
        assert.equal(quiet.status, status);
        assert.doesNotMatch(quiet.stdout + quiet.stderr, /https?:/);
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
