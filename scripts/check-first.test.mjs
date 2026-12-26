import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));
const before = "---\nid: 0042\ntitle: confidential\n---\n\n";
const line = "План 👩🏽‍💻 Cafe\u0301";
const names = ["opening copy.md", "after edit.md", "new revision.md"];

function check(source, draft, status, match, { latest, stdin = false, summary = true, extra = [] } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "first-save-"));
  const files = [source, draft, latest];
  const present = names.filter((_, i) => files[i] !== undefined);
  try {
    for (const [i, name] of present.entries()) writeFileSync(join(cwd, name), files[i]);
    const args = [script, stdin ? "--stdin" : names[0]];
    if (draft !== undefined) args.push("--expect", names[1]);
    if (latest !== undefined) args.push("--latest", names[2]);
    args.push(...extra);
    if (summary) args.push("--summary");
    const child = spawnSync(process.execPath, args, { cwd, encoding: "utf8", input: stdin ? source : "", timeout: 10000 });
    assert.ifError(child.error);
    assert.equal(child.signal, null);
    const output = child.stdout + child.stderr;
    assert.equal(child.status, status, output);
    assert.match(output, match);
    assert.doesNotMatch(output, /first-save-|opening copy|after edit|new revision|confidential|0042|План|👩|Cafe/);
    if (summary) assert.doesNotMatch(output, /(?:line|byte) \d|\.md|https?:/i);
    if (status === 0) {
      assert.match(output, /PASS open and save\nPASS first paragraph(?: on line \d+)?\nPASS reopen and save again\n$/);
    } else {
      assert.doesNotMatch(output, /PASS first paragraph|PASS reopen/);
    }
    assert.deepEqual(readdirSync(cwd).sort(), present.sort());
    for (const [i, name] of names.entries()) {
      if (files[i] !== undefined) assert.deepEqual(readFileSync(join(cwd, name)), Buffer.from(files[i]));
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("replays the first plain line and reopens it without losing front matter, whitespace or Unicode", () => {
  for (const source of ["", "\ufeff", "\n\n", before, before.slice(0, -1), "\ufeff" + before.replaceAll("\n", "\r\n")]) {
    check(source, source + line + (source.includes("\r") ? "\r\n" : "\n"), 0, /PASS first paragraph/);
  }
  check(before, before + line + "\n", 0, /PASS first paragraph on line 6/, { summary: false });
  check(before.slice(0, -2), before.slice(0, -1) + line + "\n", 0, /PASS first paragraph on line 5/, { summary: false });
});

test("distinguishes a missing or mismatched final newline from an unsupported edit", () => {
  check("", line, 1, /REVIEW first paragraph/);
  check(before, before + line + "\r\n", 1, /REVIEW first paragraph/);
  check("", line, 1, /final newline/i, { summary: false });
});

test("skips other edits and never turns a requested task check into a paragraph pass", () => {
  for (const draft of [
    before, before.replace("0042", "0043") + line + "\n", before.slice(0, -1) + line + "\n",
    "\ufeff" + before + line + "\n", before + "\n" + line + "\n", before + "  " + line + "\n",
    ...["# Heading", "- [ ] Task", "**bold**", "[link](x)", "a\nb", "a\n\nb", "a\n", "a ", "    code"]
      .map(value => before + value + "\n"),
  ]) check(before, draft, 2, /SKIP edit/);
  check("", line + "\n", 2, /SKIP edit/, { extra: ["--check", "1"] });
  check("", undefined, 2, /--expect/);
  check(before, undefined, 2, /--expect/, { summary: false });
});

test("handles a separate YAML update, still requires a real original from stdin", () => {
  const edited = before + line + "\n";
  const latest = before.replace("0042", "0043");
  check(before, edited, 0, /Using the latest YAML/, { latest });
  check(before, edited, 2, /SKIP edit/, { latest: latest + "other change\n" });
  check(before, edited, 0, /PASS first paragraph/, { stdin: true });
  check("", line + "\n", 2, /Empty input/, { stdin: true });
});
