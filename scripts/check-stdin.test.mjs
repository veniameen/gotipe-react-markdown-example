import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const checker = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));
const draft = "private draft.md";
const options = ["--stdin", "--expect", draft, "--summary"];

function run(input, edited, status, args = options, nodeArgs = []) {
  const cwd = mkdtempSync(join(tmpdir(), "plan-pipe-"));
  const file = join(cwd, draft);
  try {
    writeFileSync(file, edited);
    const child = spawnSync(process.execPath, [...nodeArgs, checker, ...args], {
      cwd, input, encoding: "utf8", timeout: 10000,
    });
    assert.ifError(child.error);
    const output = child.stdout + child.stderr;
    assert.equal(child.status, status, output);
    assert.doesNotMatch(output, /private draft|confidential|Привет|📝|https?:/);
    assert.deepEqual(readFileSync(file), Buffer.from(edited));
    assert.deepEqual(readdirSync(cwd), [draft]);
    if (status !== 0) assert.doesNotMatch(output, /PASS reopen/);
    return output;
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}

test("replays a paragraph edit and a checkbox toggle from bytes on stdin and preserves YAML, BOM, Unicode and CRLF", () => {
  const original = "\uFEFF---\r\nstatus: confidential\r\n---\r\n\r\nПривет 📝 Friday.\r\n";
  const edit = original.replace("Friday", "Monday");
  const output = run(original, edit, 0);
  assert.equal(output, "GoTipe Markdown [sample / own file]\nPASS open and save\nPASS paragraph wording\nPASS reopen and save again\n");
  assert.match(run("- [ ] confidential\n", "- [x] confidential\n", 0), /PASS checkbox toggle/);
  assert.match(run(original, edit.replaceAll("\r\n", "\n"), 2), /SKIP/);
  assert.match(run(original, original, 2), /SKIP/);
});

test("rejects a missing or invalid original before checking the working file", () => {
  for (const invalid of ["", "a\0b", Buffer.from([0xc3, 0x28])]) {
    const output = run(invalid, "confidential", 2);
    assert.doesNotMatch(output, /PASS|file not found/i);
    assert.match(output, invalid === "" ? /empty/i : /UTF-8/);
  }
  const tty = ["--import", "data:text/javascript,process.stdin.isTTY%3Dtrue"];
  assert.match(run("", "confidential", 2, options, tty), /pipe/i);
});

test("applies the 1 MiB limit to incoming bytes including a multibyte character across the 64 KiB boundary", () => {
  const length = 1024 * 1024;
  const prefix = "Ship Friday.\n\n```\n";
  const fence = "\n```\n";
  const body = "a".repeat(65535 - prefix.length) + "📝";
  const source = prefix + body + "b".repeat(length - Buffer.byteLength(prefix + body + fence)) + fence;
  assert.equal(Buffer.byteLength(source), length);
  const edit = source.replace("Friday", "Monday");
  assert.match(run(source, edit, 0), /PASS reopen/);
  assert.match(run(source + "a", edit, 2), /1 MiB/);
});

test("only accepts --stdin for the original in a two-way comparison", () => {
  for (const args of [
    ["--stdin"], ["--stdin", "--roundtrip"], ["--stdin", "--toggle", "4"],
    ["--stdin", "--expect", draft, "--latest", draft],
    [draft, "--expect", "--stdin"], [draft, "--expect", draft, "--latest", "--stdin"],
  ]) {
    assert.match(run("", "confidential", 2, [...args, "--summary"]), /Usage/);
  }
});

test("a missing single plan gives a runnable local example without reading a substitute", () => {
  for (const args of [[], ["2"], ["--roundtrip"]]) {
    const output = run("", "confidential", 2, ["private draft missing.md", ...args]);
    assert.match(output, /current folder/);
    assert.match(output, /node scripts\/check-plan.mjs samples\/PLAN.md/);
    assert.doesNotMatch(output, /PASS/);
    assert.equal(run("", "confidential", 2, ["private draft missing.md", ...args, "--summary"]), "File not found.\n");
  }
});
