import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkTarget } from "./target.mjs";
import { changed, current, expected, reviewed, short } from "./cases.mjs";

const read = name => readFileSync(new URL(name, import.meta.url), "utf8");
const check = (...args) => {
  const run = spawnSync(process.execPath, ["check-target.mjs", ...args], {
    cwd: new URL(".", import.meta.url), encoding: "utf8"
  });
  assert.ifError(run.error);
  return [run.status, run.stdout + run.stderr];
};

test("the documented commands inspect a real paragraph and stop at a stale fenced example", () => {
  assert.equal(read("release.md"), current);
  assert.equal(read("returned.md"), expected);
  const original = read("with-example.md");
  assert.ok(original.startsWith(changed));
  const [ok, text] = check("release.md", "reviewed.json", "11", "returned.md");
  assert.equal(ok, 0);
  assert.match(text, /^TARGET line 11, heading on line 9\. Returned bytes match\./);
  assert.deepEqual(check("with-example.md", "reviewed.json", "11"),
    [2, "REVIEW inside codeBlock (line 18).\n"]);
  assert.equal(read("with-example.md"), original);
});

test("reject a short proposal when the only occurrence is Web", () => {
  assert.deepEqual(checkTarget(changed, short, 11), { reason: "wrong line", line: 7, heading: 5 });
  assert.equal(checkTarget(current, short, 11).reason, "ambiguous");
  assert.equal(checkTarget(changed, reviewed, 11).reason, "missing");
  assert.equal(checkTarget(current.trimEnd(), reviewed, 11).reason, "missing");
  for (const prefix of ["#", "## Archived ", "Archive says "]) {
    const nested = current.replace("## Mobile", prefix + "## Mobile");
    assert.equal(checkTarget(nested, reviewed, 11).reason, "heading differs");
  }
  const repeated = current.replace("## Mobile review", "## Mobile review\n\nOld ## Mobile review");
  assert.equal(checkTarget(repeated, reviewed, 13).reason, "heading differs");
  assert.equal(checkTarget(current + current, reviewed, 11).reason, "ambiguous");
});

for (const newline of ["\n", "\r\n"]) {
  const convert = source => source.replaceAll("\n", newline);
  test("reject a copy in either kind of fenced example " + JSON.stringify(newline), () => {
    for (const fence of ["~~~", "\x60\x60\x60"]) {
      const file = convert(changed + "\n" + fence + "md\n## Mobile review\n\nStatus: queued.\n" + fence);
      assert.deepEqual(checkTarget(file, reviewed, 16), { reason: "inside codeBlock", line: 16 });
    }
  });
  test("keep UTF-8 bytes before and after the edit " + JSON.stringify(newline), () => {
    const file = convert("\uFEFF---\nstatus: queued\n---\n\n## Язык 🪪\n\nCafe\u0301 queued.\n");
    const proposal = { ...short, before: "Cafe\u0301 " };
    const exact = file.replace("queued.", "ready.");
    assert.deepEqual(checkTarget(file, proposal, 7, exact), { line: 7, heading: 5 });
    for (const copy of [exact.slice(1), exact.normalize(), exact.trimEnd(), exact + "\r\n",
      file.replace("queued", "ready"), exact.replaceAll(newline, newline === "\n" ? "\r\n" : "\n")]) {
      assert.match(checkTarget(file, proposal, 7, copy).reason, /differs/);
    }
  });
}

test("change neither syntax nor a heading, YAML, code, nested or formatted block", () => {
  for (const file of ["## queued", "    queued", "---\nname: queued\n---\n", "> queued", "* queued",
    "queued\nnext\n", "a **queued** row", "x [queued](https://example.org)", "a \x60queued\x60 row"]) {
    assert.ok(checkTarget(file, short, 1).reason);
  }
  for (const text of ["# Title", "**ready**", "[ready](url)", "- ready", "---"]) {
    assert.equal(checkTarget("queued", { ...short, text }, 1).reason, "paragraph structure changed");
  }
  assert.equal(checkTarget("queued", short, 1, "ready").reason, undefined);
});

test("refuse empty quotes, multiline edits, malformed input, extra fields and invalid line numbers", () => {
  for (const fields of [{ quote: "" }, { text: "" }, { text: "line\vbreak" }, { text: "some\ftext" }, { text: "ok\u2028extra" }, { text: "new\u0085paragraph" }, { quote: "\u2029" }, { text: "\ud800" }, { quote: "\0" },
    { text: "queued" }, { text: "x\ny" }, { before: null }, { after: 12 }, { extra: "hidden" }]) {
    assert.throws(() => checkTarget(current, { ...short, ...fields }, 11), TypeError);
  }
  for (const arg of ["", "0", "-1", "3.4", "1e1", "9999999999999999999999"]) {
    assert.equal(check("release.md", "reviewed.json", arg)[0], 1);
  }
});

test("CLI keeps file text, paths and unexpected input out of diagnostics", t => {
  const root = mkdtempSync(join(tmpdir(), "target-check-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, "sensitive.md");
  const reply = join(root, "sensitive.json");
  writeFileSync(file, "sensitive queued.");
  writeFileSync(reply, JSON.stringify(short));
  for (const [args, status] of [
    [[file, reply, "1"], 0],
    [[file, reply, "2"], 2],
    [[file, file, "1"], 1],
    [[root, reply, "1"], 1],
    [[file, reply, "1", file], 2],
    [[file + ".absent", reply, "1"], 1]
  ]) {
    const [exit, message] = check(...args);
    assert.equal(exit, status);
    assert.doesNotMatch(message, /sensitive|queued/);
  }
  assert.equal(readFileSync(file, "utf8"), "sensitive queued.");
  writeFileSync(reply, JSON.stringify(short).replace('"text":', '"\\u0074ext":"wrong","text":'));
  assert.equal(check(file, reply, "1")[0], 1);
  writeFileSync(reply, JSON.stringify({ ...short, text: '"a:b" and "c"' }));
  assert.equal(check(file, reply, "1")[0], 0);
  for (const invalid of [Buffer.from([0xff, 0x80]), Buffer.alloc(1048577, 0x20), "bad\0data"]) {
    writeFileSync(file, invalid);
    assert.equal(check(file, reply, "1")[0], 1);
  }
});

test("the walk keeps YAML, BOM, mixed line endings, tab and trailing spaces", async () => {
  const walk = await import("./walk.mjs");
  const { original, expected: copy, edit } = walk;
  assert.equal(Buffer.byteLength(original), 95);
  assert.equal(Buffer.byteLength(copy), 89);
  assert.deepEqual(checkTarget(original, edit, 8, copy), { line: 8, heading: 5 });
  assert.equal(checkTarget(original, { ...edit, before: "", after: "" }, 8).reason, "ambiguous");
  assert.match(checkTarget(original, edit, 8, copy.trimEnd()).reason, /differs/);
  assert.match(checkTarget(original, edit, 8, copy.replaceAll("\r\n", "\n")).reason, /differs/);
  assert.ok(checkTarget("queued  ", { ...short, text: "ready " }, 1).reason);
  assert.ok(checkTarget("queued  ", { ...short, quote: "queued " }, 1).reason);
});
