import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));

function check(source, args, copy, expected = copy === undefined ? 2 : 0) {
  const dir = mkdtempSync(join(tmpdir(), "word-check-"));
  const file = join(dir, "confidential original.md");
  const edited = join(dir, "confidential copy.md");
  try {
    writeFileSync(file, source);
    if (copy !== undefined) writeFileSync(edited, copy);
    const replay = copy === undefined ? [] : ["--expect", edited];
    const child = spawnSync(process.execPath, [script, file, ...replay, ...args], {
      encoding: "utf8", timeout: 10000,
    });
    assert.ifError(child.error);
    assert.equal(child.signal, null);
    const output = child.stdout + child.stderr;
    assert.equal(child.status, expected, output);
    assert.doesNotMatch(output, /confidential|Friday|Monday|0042|16:30|🍏|Глава|Срок|https?:/);
    if (args.includes("--summary")) assert.doesNotMatch(output, /\d|\.md|scripts\//);
    if (copy === undefined) {
      assert.match(output, /SKIP edit\./);
      assert.doesNotMatch(output, /PASS reopen|PASS your edit|PASS one insertion/);
    } else {
      assert.equal(readFileSync(edited, "utf8"), copy);
      if (expected === 0) assert.match(output, /PASS paragraph wording\nPASS reopen and save again/);
      else assert.doesNotMatch(output, /PASS paragraph wording|PASS reopen/);
    }
    assert.equal(readFileSync(file, "utf8"), source);
    assert.equal(readdirSync(dir).length, copy === undefined ? 1 : 2);
    return output;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a wrapped paragraph can use an edited copy when insertion is unavailable", () => {
  const text = "Review [the plan](./confidential) before the meeting\non Friday and bring the checklist.";
  for (const args of [[], ["--summary"], ["2"], ["2", "--summary"]]) {
    const hint = check(text, args);
    assert.match(hint, /--expect/);
    assert.match(hint, /--roundtrip/);
    if (!args.includes("--summary")) assert.match(hint, /node scripts\/check-plan\.mjs .*--expect /);
  }
  check(text, ["--summary"], text.replace("Friday", "Monday"));
});

test("offer the same recovery when a toggle misses and plain text follows markup", () => {
  for (const source of [
    "**confidential** on Friday.",
    "[confidential](./confidential) on Friday.",
    "`confidential` on Friday.",
    "\ufeff---\r\nid: 0042\r\nstart: 16:30\r\n---\r\n\r\n**Глава 🍏**\r\nСрок Friday\r\n",
  ]) {
    for (const args of [["--summary"], ["--toggle", "1"], ["--toggle", "1", "--summary"]]) {
      assert.match(check(source, args), /--expect/);
    }
    check(source, ["--summary"], source.replace("Friday", "Monday"));
  }
});

test("a line request never suggests another line, a marked word or punctuation", () => {
  const text = "**confidential**\r\n[confidential](./confidential)\r\nСрок Friday.";
  for (const line of ["1", "2", "7"]) {
    assert.doesNotMatch(check(text, [line, "--summary"]), /--expect/);
  }
  assert.match(check(text, ["3", "--summary"]), /--expect/);
  for (const source of [
    "**confidential**. &#52;", "**confidential**.", "`confidential` [confidential](./confidential)",
    "~~~\nconfidential\n~~~", "> confidential", "# confidential", "**confidential**\n**Friday**",
  ]) {
    for (const args of [[], ["--toggle", "2", "--summary"]]) {
      assert.doesNotMatch(check(source, args), /--expect/);
    }
  }
});

test("the second line alone can supply a plain word in a non-English plan", () => {
  const source = "\ufeff[🍏](./confidential)\r\nСрок\r\n";
  assert.match(check(source, ["2", "--summary"]), /--expect/);
  assert.doesNotMatch(check(source, ["1", "--summary"]), /--expect/);
  check(source, ["--summary"], source.replace("Срок", "Сроки"));
});

test("an eligible word can still expose a formatting change on save", () => {
  const text = "__confidential__ on Friday.";
  assert.match(check(text, ["--summary"]), /--expect/);
  const review = check(text, ["--summary"], text.replace("Friday", "Monday"), 1);
  assert.match(review, /REVIEW paragraph wording.*on the same line/);
});
