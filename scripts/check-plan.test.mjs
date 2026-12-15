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

test("checks no-op, one scoped edit and reopen on the built-in release plan", () => {
  const result = run();
  assert.equal(result.status, 0);
  assert.equal(
    result.output,
    "PASS open and save\nPASS one insertion on line 10\nPASS reopen and save again\n",
  );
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
