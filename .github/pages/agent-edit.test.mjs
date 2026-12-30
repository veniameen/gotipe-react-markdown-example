import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { changed, current, expected, reviewed, short } from "../../agent-edit/cases.mjs";
import { base } from "./metadata.mjs";
import { publishPlayground } from "./playground.mjs";

// Install agent-edit's locked packages first. Run the exact editor script as a
// module from that directory so the bare import resolves locally, without a CDN.
function replay(script, plan, messages, proposals) {
  const inspect = `
    console.log(JSON.stringify({
      plan, short, reviewed,
      results: [short, reviewed].map(edit => applyAnchoredEdits(plan, [edit])),
    }));
  `;
  const output = execFileSync(process.execPath, ["--input-type=module", "-"], {
    cwd: new URL("../../agent-edit/", import.meta.url),
    input: script + inspect,
    encoding: "utf8",
  });
  const lines = output.trimEnd().split(/\r?\n/);
  const observed = JSON.parse(lines.pop());
  assert.deepEqual(observed, { plan, short, reviewed, results: proposals });
  assert.deepEqual(lines, messages);
}

test("the editable Markdown replay compares both proposals on the same revision", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "gotipe-playground-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await publishPlayground(base, directory);
  const read = async (name) => JSON.parse(await readFile(join(directory, name), "utf8"));
  const config = await read("agent-edit.json");
  assert.equal(config.activeEditor, "script");
  assert.equal(config.script.language, "javascript");
  assert.deepEqual(config.tools, { status: "full", active: "console" });
  assert.deepEqual(config.imports, {
    "@gotipe/suggestions": "https://esm.sh/@gotipe/suggestions@0.1.4?bundle&deps=@gotipe/core@0.1.7",
  });
  assert.equal((await read("livecodes.json")).script.language, "jsx");

  const script = config.script.content;
  replay(script, changed, [
    "Word alone: WRONG ROW — Web is ready. Reject this edit.",
    "With heading: missing — no edit",
  ], [
    { ok: true, text: changed.replace("Web review\n\nStatus: queued.", "Web review\n\nStatus: ready.") },
    { ok: false, reason: "missing", index: 0 },
  ]);

  const edited = script.replace('const mobile = "blocked"', 'const mobile = "queued"');
  replay(edited, current, [
    "Word alone: ambiguous — no edit",
    "With heading: MATCH — Mobile is ready. Web stays queued.",
  ], [
    { ok: false, reason: "ambiguous", index: 0 },
    { ok: true, text: expected },
  ]);
});
