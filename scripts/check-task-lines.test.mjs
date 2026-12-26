import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));
const sample = fileURLToPath(new URL("../samples/CHECKLIST.md", import.meta.url));

function run(args, status, stdout = true, stderr = true) {
  const tty = `process.stdout.isTTY = ${stdout}; process.stderr.isTTY = ${stderr};`;
  const child = spawnSync(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(tty),
    script, ...args], { encoding: "utf8", timeout: 10000 });
  assert.ifError(child.error);
  assert.equal(child.signal, null);
  const output = child.stdout + child.stderr;
  assert.equal(child.status, status, output);
  assert.doesNotMatch(output, /confidential|private-file|0042|План|🍏|https?:|optional public/i);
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
