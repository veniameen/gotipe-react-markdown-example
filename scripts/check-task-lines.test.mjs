import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));
const sample = fileURLToPath(new URL("../samples/CHECKLIST.md", import.meta.url));

function execute(args, status, stdout = true, stderr = true) {
  const tty = `process.stdout.isTTY = ${stdout}; process.stderr.isTTY = ${stderr};`;
  const child = spawnSync(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(tty),
    script, ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(child.error);
  assert.equal(child.signal, null);
  const output = child.stdout + child.stderr;
  assert.equal(child.status, status, output);
  assert.doesNotMatch(output, /confidential|private-file|0042|План|🍏|Глава/);
  return child;
}

function run(...args) {
  const child = execute(...args);
  const output = child.stdout + child.stderr;
  assert.doesNotMatch(output, /https?:|optional public/i);
  return child;
}

function local(text, check) {
  const dir = mkdtempSync(join(tmpdir(), "task-lines-"));
  const file = join(dir, "samples", "CHECKLIST.md");
  try {
    mkdirSync(join(dir, "samples"));
    writeFileSync(file, text);
    check(file);
    assert.deepEqual(readdirSync(join(dir, "samples")), ["CHECKLIST.md"]);
    assert.equal(readFileSync(file, "utf8"), text);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("line discovery follows parsed checkboxes, including repeated labels and nested tasks", () => {
  const row = "- [ ] План e\u0301 🍏";
  for (const eol of ["\n", "\r\n"]) {
    const source = ["\ufeff---", "id: 0042", "---", "", "# confidential", "", row, "  " + row,
      "- [x] confidential", "", "```", row, "```", "", "> " + row, "", row].join(eol);
    local(source, (file) => {
      const listing = run([file, "--task-lines"], 0);
      assert.equal(listing.stderr, "");
      assert.match(listing.stdout, /^Task lines: 7, 8, 9, 17\n/);
      assert.match(listing.stdout, /--toggle/);
      assert.doesNotMatch(listing.stdout, /PASS|REVIEW/);
      const summary = run([file, "--task-lines", "--summary"], 0);
      assert.equal(summary.stderr, "");
      assert.doesNotMatch(summary.stdout, /\d|PASS|REVIEW|\.md/);
      assert.match(summary.stdout, /without --summary/);
    });
  }
});

test("discovery cannot accidentally run an edit, even with no eligible checkboxes", () => {
  for (const text of ["", "A paragraph.", "```md\n- [ ] confidential\n```", "> - [x] confidential"]) {
    local(text, (file) => {
      for (const extra of [[], ["--summary"]]) {
        const { stdout, stderr } = run([file, "--task-lines", ...extra], 2);
        assert.match(stdout + stderr, /No eligible/);
        assert.doesNotMatch(stdout + stderr, /PASS|REVIEW|Task lines:/);
      }
    });
  }
  for (const args of [[sample, "--task-lines", "3"], ["--task-lines"], ["--stdin", "--task-lines"],
    [sample, "--expect", "--task-lines"], [sample, "--task-lines", "--toggle", "4"]]) {
    assert.match(run(args, 2).stderr, /Usage/);
  }
});

test("only successful interactive sample toggles suggest the next local command", () => {
  const args = [sample, "--toggle", "4"];
  const tty = run(args, 0);
  assert.match(tty.stderr, /quoted path/);
  assert.match(tty.stderr, /--task-lines/);
  for (const [out, err] of [[false, true], [true, false], [false, false]]) {
    const other = run(args, 0, out, err);
    assert.equal(other.stdout, tty.stdout);
    assert.equal(other.stderr, "");
  }
  assert.equal(run([...args, "--summary"], 0).stderr, "");
  assert.doesNotMatch(run([sample, "--toggle", "2"], 2).stderr, /quoted path/);
  local(readFileSync(sample, "utf8"), (file) => {
    assert.equal(run([file, "--toggle", "4"], 0).stderr, "");
    assert.match(run([file, "--toggle", "2"], 2).stderr, /SKIP edit/);
  });
});

test("all candidates remain visible beyond the five suggestions for a missed row", () => {
  local(Array.from({ length: 12 }, () => "- [x] confidential").join("\n"), (file) => {
    const result = run([file, "--task-lines"], 0, false, false);
    assert.equal(result.stdout.split("\n")[0], "Task lines: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12");
    assert.equal(result.stderr, "");
  });
});

test("the checker keeps the requested direction in task hints without asking for public replies", () => {
  const help = spawnSync(process.execPath, [script, "--help"], { encoding: "utf8" });
  assert.equal(help.status, 0);
  const lines = run([sample, "--task-lines"], 0).stdout;
  for (const [option, line] of [["--check", "6"], ["--uncheck", "5"]]) {
    assert.ok(lines.includes(option));
    assert.ok(help.stdout.includes(`samples/MEETING.md ${option} ${line} --summary`));
    const miss = run([sample, option, "2"], 2);
    assert.ok(miss.stderr.includes(`Use ${option} with the line you intended`));
    assert.doesNotMatch(miss.stderr, /--toggle|https?:/);
    const file = sample.replace("CHECKLIST.md", "MEETING.md");
    const tty = run([file, option, line], 0);
    assert.ok(tty.stderr.includes(`in place of ${option}`));
    assert.doesNotMatch(tty.stderr, /https?:/);
    assert.equal(run([file, option, line, "--summary"], 0).stderr, "");
  }
});

test("a missed checkbox on a local copy offers the existing feedback thread after the local hint", () => {
  const dir = mkdtempSync(join(tmpdir(), "task-help-"));
  const file = join(dir, "private-file Глава.md");
  const source = "\ufeff---\r\nid: 0042\r\n---\r\n\r\n# План 🍏\r\n\r\n- [ ] confidential\r\n- [x] confidential\r\n";
  const thread = "https://github.com/veniameen/gotipe/issues/2";
  try {
    writeFileSync(file, source);
    for (const action of ["--toggle", "--check", "--uncheck"]) {
      const args = [file, action, "6"];
      const missed = execute(args, 2);
      assert.equal(missed.stdout, "PASS open and save\n");
      assert.match(missed.stderr, /SKIP edit\. Check task lines 7, 8/);
      assert.ok(missed.stderr.includes("Use " + action + " with the line you intended"));
      assert.deepEqual(missed.stderr.match(/https?:\/\/\S+/g), [thread]);
      assert.match(missed.stderr, /label.*locally/i);
      assert.match(missed.stderr, /optional.*public.*omit.*paths.*private.*credentials/i);
      assert.ok(missed.stderr.indexOf(thread) > missed.stderr.indexOf("SKIP edit."));
      for (const [out, err] of [[false, true], [true, false], [false, false]]) {
        const redirected = run(args, 2, out, err);
        assert.equal(redirected.stdout, missed.stdout);
        assert.match(redirected.stderr, /SKIP edit\./);
      }
      const summary = run([...args, "--summary"], 2);
      assert.doesNotMatch(summary.stdout + summary.stderr, /\d|\.md|scripts\//);
    }
    for (const args of [[file, "--check", "8"], [file, "--uncheck", "7"], [file, "--check", "0"],
      [sample, "--toggle", "2"], [join(dir, "missing.md"), "--toggle", "3"]]) run(args, 2);
    assert.equal(readFileSync(file, "utf8"), source);
    writeFileSync(file, "```md\n- [ ] confidential\n```");
    const fenced = execute([file, "--toggle", "2"], 2);
    assert.match(fenced.stderr, /No eligible checkbox/);
    assert.deepEqual(fenced.stderr.match(/https?:\/\/\S+/g), [thread]);
    assert.deepEqual(readdirSync(dir), ["private-file Глава.md"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a skipped copy comparison offers help locally without including file data", () => {
  const dir = mkdtempSync(join(tmpdir(), "copy-help-"));
  const file = join(dir, "private-file.md");
  const copy = join(dir, "confidential.md");
  const before = "[0042] Глава 🍏.\n";
  const after = "\\[0042\\] План 🍏.\n";
  const args = [file, "--expect", copy];
  try {
    writeFileSync(file, before);
    writeFileSync(copy, after);
    const { stdout, stderr } = execute(args, 2);
    assert.equal(stdout, "PASS open and save\n");
    assert.match(stderr, /backslash.*bracket/);
    assert.match(stderr, /made-up example/);
    assert.match(stderr, /optional public.*omit.*paths.*private.*credentials/i);
    assert.ok(stderr.indexOf("https:") > stderr.indexOf("SKIP edit."));
    assert.deepEqual(stderr.match(/https?:\/\/\S+/g), [
      "https://github.com/veniameen/gotipe/issues/2",
    ]);
    for (const [out, err] of [[false, true], [true, false], [false, false]]) {
      assert.match(run(args, 2, out, err).stderr, /SKIP edit/);
    }
    run([...args, "--summary"], 2);
    run([...args, "--check", "1"], 2);
    run([file, "--expect", file], 2);
    local(before, (sampleFile) => run([sampleFile, "--expect", copy], 2));
    local(after, (sampleCopy) => run([file, "--expect", sampleCopy], 2));
    assert.equal(readFileSync(file, "utf8"), before);
    assert.equal(readFileSync(copy, "utf8"), after);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("distinguishes a local replay from saving the user's file", () => {
  const dir = mkdtempSync(join(tmpdir(), "plan-replay-"));
  const file = join(dir, "private-file.md");
  const copy = join(dir, "confidential copy.md");
  const source = "---\r\nid: 0042\r\n---\r\n\r\n- [ ] confidential 🍏\r\n";
  try {
    writeFileSync(file, source);
    writeFileSync(copy, source.replace("[ ]", "[x]"));
    for (const flags of [["--check", "5"], ["--expect", copy, "--check", "5"]]) {
      const result = execute([file, ...flags], 0);
      assert.deepEqual(result.stderr.match(/https?:\/\/\S+/g), [
        "https://github.com/veniameen/gotipe/issues/2",
        "https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i",
      ]);
      assert.match(result.stderr, /in memory.*files.*unchanged/i);
      assert.match(result.stderr, /task/i);
      assert.doesNotMatch(result.stderr, /0042|🍏|issue[s]?\/new|\.md\b/);
      assert.equal(result.stdout, run([file, ...flags], 0, false, false).stdout);
      assert.equal(run([file, ...flags, "--summary"], 0).stderr, "");
    }
    assert.equal(readFileSync(file, "utf8"), source);
    assert.equal(readFileSync(copy, "utf8"), source.replace("[ ]", "[x]"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("never asks for feedback on the release exercise or a replay with a bundled copy", () => {
  const fixture = (name) => fileURLToPath(new URL("../samples/" + name + ".md", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "plan-exercise-"));
  const file = join(dir, "private-file.md");
  const copy = join(dir, "confidential edit.md");
  try {
    writeFileSync(file, readFileSync(fixture("RELEASE")));
    writeFileSync(copy, readFileSync(fixture("CHECKED")));
    for (const [original, edit] of [[fixture("RELEASE"), fixture("CHECKED")], [file, fixture("CHECKED")], [file, copy]]) {
      const result = run([original, "--expect", edit, "--latest", fixture("UPDATED"), "--check", "9"], 0);
      assert.match(result.stdout, /PASS checkbox checked on line 10 \(original line 9\)/);
      assert.equal(result.stderr, "");
    }
    for (const args of [[file, "--expect", fixture("CHECKED")], [fixture("RELEASE"), "--check", "9"],
      [fixture("CHECKED"), "--uncheck", "9"], [fixture("UPDATED"), "--check", "10"]]) {
      run(args, 0);
    }
    run([fixture("RELEASE"), "--check", "4"], 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
