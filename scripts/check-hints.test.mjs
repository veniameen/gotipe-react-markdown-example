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

test("the suggested wording edit preserves underscore emphasis", () => {
  const text = "__confidential__ on Friday.";
  assert.match(check(text, ["--summary"]), /--expect/);
  check(text, ["--summary"], text.replace("Friday", "Monday"));
});

test("an eligible word beside a reference link can still expose a formatting change on save", () => {
  const text = "__confidential__ [see][guide] on Friday.\n\n[guide]: guide.md\n";
  assert.match(check(text, ["--summary"]), /--expect/);
  const review = check(text, ["--summary"], text.replace("Friday", "Monday"), 1);
  assert.match(review, /REVIEW paragraph wording.*on the same line/);
});

test("the first difference in a saved copy can precede the word the reader changed", () => {
  const before = "\ufeff---\r\nid: 0042\r\n---\r\n\r\n# Глава 🍏\r\n\r\n[16:30] Friday.\r\n";
  const after = before.replace("[16:30] Friday", "\\[16:30\\] Monday");
  const hint = check(before, [], after, 2);
  assert.match(hint, /SKIP edit\. The first difference is on line 7\./);
  assert.match(hint, /edited copy adds a backslash before a square bracket/i);
  assert.match(hint, /fresh copy.*raw Markdown/i);
  assert.doesNotMatch(hint, /REVIEW|Try one plain word/);
  const reverse = check(after, [], before, 2);
  assert.match(reverse, /edited copy removes a backslash before a square bracket/i);
  const short = check(before, ["--summary"], after, 2);
  assert.match(short, /bracket/i);
  assert.doesNotMatch(short, /first difference is on line/);
});

test("do not infer bracket changes from unrelated edits or override stronger hints", () => {
  const text = "[16:30] Friday.\n\nNext step.\n";
  const escaped = "\\[16:30\\] Monday.\n\nNext step.\n";
  for (const [copy, reason] of [
    [escaped.replaceAll("\n", "\r\n"), /line endings/],
    [escaped.replace("Next", "Last"), /multiple lines/],
    [escaped.slice(0, -1), /final newline/],
    ["\\**Monday**.\n\nNext step.\n", /one plain word/],
  ]) {
    const hint = check(text, [], copy, 2);
    assert.match(hint, reason);
    assert.doesNotMatch(hint, /bracket|backslash/);
  }
  check(text, ["--summary"], text.replace("Next", "Last"));
  check(text, ["--summary"], text.replace("Friday", "Monday"));
});

test("review an unexpected bracket escape when the file contains a link definition", () => {
  const text = "[16:30] Friday.\n\n[other]: other.md\n";
  const review = check(text, ["--summary"], text.replace("Friday", "Monday"), 1);
  assert.match(review, /REVIEW paragraph wording first unexpected difference on the same line/);
});

test("locates a header change in the draft without exposing the field or the changed line", () => {
  const source = "\ufeff---\r\nsecretKey: 0042\r\n---\r\n\r\nСрок Friday 🍏.\r\n";
  const header = source.replace("0042", "0043");
  const both = header.replace("Friday", "Monday");
  for (const flags of [[], ["--one-word"], ["--one-word", "--summary"]]) {
    for (const copy of [header, header.replace("---\r\n\r\n", "newField: confidential\r\n...\r\n\r\n"),
      both, both.replace("secretKey", "# Глава\r\nsecretKey")]) {
      const result = check(source, flags, copy, 2);
      assert.match(result, /SKIP edit\. The YAML header already differs in the draft\./);
      assert.match(result, copy.includes("Monday") ? /The body also changed\./ : /The body is unchanged\./);
      assert.doesNotMatch(result, /secretKey|newField|0043|PASS one word|PASS saved file/);
    }
  }
});

test("encoding and newline hints take precedence over a header change", () => {
  const source = "---\ntitle: confidential\n---\n\nShip Friday.\n";
  const both = source.replace("confidential", "hidden").replace("Friday", "Monday");
  for (const [copy, reason] of [
    ["\ufeff" + both, /byte order mark/],
    [both.replaceAll("\n", "\r\n"), /line endings/],
    [both.slice(0, -1), /missing final newline/],
  ]) {
    const result = check(source, ["--one-word"], copy, 2);
    assert.match(result, reason);
    assert.doesNotMatch(result, /hidden|YAML|body also changed/);
  }
});

test("keep general edit hints for dividers, incomplete fences and ambiguous front matter", () => {
  for (const source of [
    "Friday.\n\n---\n\nconfidential\n---\n",
    "---\nconfidential\n---\n\nFriday.\n",
    "---\ntitle: confidential\n\nFriday.\n",
    "---\ntitle: [confidential\n---\n\nFriday.\n",
    "---\ntitle: confidential\ntitle: invalid\n---\n\nFriday.\n",
    "---\ntitle: confidential\n---\n\nFriday.\n",
  ]) {
    const copy = source.replace("confidential", "hidden").replace("Friday", "Monday")
      .replace("title: hidden\n---", "title: hidden\n--");
    const result = check(source, ["--one-word", "--summary"], copy, 2);
    assert.match(result, /SKIP edit\./);
    assert.doesNotMatch(result, /YAML|body also changed|hidden/);
  }
});

test("a removed field keeps the body boundary even without a final newline", () => {
  const source = "---\ntitle: confidential\nstatus: 'pending review'\n---\nFriday.";
  const draft = source.replace("status: 'pending review'\n", "");
  const result = check(source, ["--summary"], draft, 2);
  assert.match(result, /YAML header already differs in the draft\. The body is unchanged\./);
  assert.doesNotMatch(result, /title|status|pending review|line endings/);
});
