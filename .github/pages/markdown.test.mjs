import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { base } from "./metadata.mjs";
import { publishPlayground } from "./playground.mjs";

// Exercise the same first-line switch a reader edits in LiveCodes. The local
// dependency resolves from the React app, so the test needs no network access.
async function example(t, name, toggle) {
  const dir = await mkdtemp(join(tmpdir(), "gotipe-markdown-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await publishPlayground(base, dir);
  const config = JSON.parse(await readFile(join(dir, `${name}.json`), "utf8"));
  assert.deepEqual(config.imports, { "@gotipe/markdown": "https://esm.sh/@gotipe/markdown@0.1.4" });
  assert.deepEqual(config.tools, { status: "full", active: "console" });
  const first = `const ${toggle} = true;`;
  assert.equal(config.script.content.split("\n")[0], first);
  return (value) => execFileSync(process.execPath, ["--input-type=module", "-"], {
    cwd: new URL("../../", import.meta.url),
    input: config.script.content.replace(first, `const ${toggle} = ${value};`),
    encoding: "utf8",
  }).trimEnd().split(/\r?\n/);
}

test("a visible word maps to its label or bold text, skipping the URL", async (t) => {
  const run = await example(t, "selection", "second");
  for (const [second, editor, source] of [[true, 13, 18], [false, 5, 7]]) {
    assert.deepEqual(run(second), [
      "Open Plan or Plan.",
      `Editor ${editor} → Markdown ${source}`,
      "Open **Plan** or [Plan](Plan.md).",
      " ".repeat(source) + "^^^^",
      'Selected "Plan"',
    ]);
  }
});

test("the source snapshot preserves the heading, CRLF and missing final newline", async (t) => {
  const run = await example(t, "snapshot", "keepSnapshot");
  const original = '24 bytes "Plan\\r\\n====\\r\\n\\r\\n- [ ] Ship"';
  assert.deepEqual(run(true), [`Source · ${original}`, `Saved · ${original}`, "Exact copy"]);
  assert.deepEqual(run(false), [
    `Source · ${original}`, 'Saved · 19 bytes "# Plan\\n\\n- [ ] Ship\\n"', "Formatting changed",
  ]);
});

test("resaving a Mobile edit can change the hard break under Web too", async (t) => {
  const run = await example(t, "breaks", "keepSnapshot");
  const latest = [
    "Before save",
    "## Web",
    "",
    "Requires 3.4.5··",
    "or later.",
    "",
    "## Mobile",
    "",
    "Requires 3.4.7··",
    "or later.",
  ];
  assert.deepEqual(run(true), [...latest, "After save", ...latest.slice(1), "Exact copy"]);
  assert.deepEqual(run(false), [
    ...latest,
    "After save",
    "## Web",
    "",
    "Requires 3.4.5\\",
    "or later.",
    "",
    "## Mobile",
    "",
    "Requires 3.4.7\\",
    "or later.",
    "Both hard breaks changed",
  ]);
});

test("moving an escape changes the owner without changing file size or cell count", async (t) => {
  const run = await example(t, "table", "moveEscape");
  const script = await readFile(new URL("table.js", import.meta.url), "utf8");
  const sample = await readFile(new URL("../../samples/HANDOFF.md", import.meta.url), "utf8");
  assert.ok(script.includes("const original = String.raw`" + sample + "`;"));
  const before = '118 bytes ["Docs | Beta","Jo"]';
  const after = '118 bytes ["Docs","Beta | Jo"]';
  for (const move of [true, false]) {
    assert.deepEqual(run(move), [
      "Original " + before,
      "Candidate " + (move ? after : before),
      move ? "Check the table too" : "Only the task changed",
    ]);
  }
});
