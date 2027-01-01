import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { build } from "vite";
import { packDownload } from "./pack-download.mjs";

const name = "gotipe-markdown-check";
const entry = "scripts/check-plan.mjs";
const tests = ["scripts/check-task-lines.test.mjs", "scripts/check-plan.test.mjs", "scripts/check-first.test.mjs", "scripts/check-latest.test.mjs", "scripts/check-hints.test.mjs", "scripts/check-intent.test.mjs", "scripts/check-stdin.test.mjs", "scripts/check-subtasks.test.mjs"];

async function bundle() {
  const result = await build({
    configFile: false,
    envDir: false,
    publicDir: false,
    ssr: { noExternal: true },
    build: {
      ssr: entry,
      target: "node22",
      minify: false,
      write: false,
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  assert.equal(result.output.length, 1);
  const [chunk] = result.output;
  assert.equal(chunk.type, "chunk");
  assert.equal(chunk.facadeModuleId, resolve(entry));
  // No UI, external npm packages or local configuration in the standalone file.
  const sources = new Set([
    resolve(entry),
    resolve("scripts/plan-input.mjs"),
    resolve("scripts/terminal-hints.mjs"),
    resolve("scripts/plain-text.mjs"),
    resolve("scripts/emphasis.mjs"),
    resolve("scripts/list-rows.mjs"),
  ]);
  for (const id of Object.keys(chunk.modules)) {
    if (id === "\0rolldown/runtime.js" || sources.has(id)) continue;
    assert.match(relative(".", id), /^node_modules\/@gotipe\/(core|markdown)\/dist\/[\w-]+\.js$/);
  }
  assert(chunk.imports.every((id) => ["node:buffer", "node:fs", "node:module", "node:path"].includes(id)));
  assert(chunk.dynamicImports.every((id) => id === chunk.fileName));
  assert(!chunk.code.includes(process.cwd()));
  return "// Built from scripts/check-plan.mjs. See NOTICES.txt for versions and licenses.\n" + chunk.code;
}

export async function prepareOffline() {
  // The Pages job builds this companion separately, outside the CLI module graph.
  // Its licenses are embedded. Verify the exact UTF-8 bytes before packaging.
  const html = await readFile(".offline-editor/dist/Open.html");
  const expected = "74f280e3385ef0ff37bfec651fa2115e8213c967ebaa4cc373f13d6f39fffcf2";
  assert.equal(createHash("sha256").update(html).digest("hex"), expected, "Review the offline editor before packaging");
  const files = new Map([
    ["Open.html", html.toString("utf8")],
    [entry, await bundle()],
    ...await Promise.all(tests.map(async (path) => [path, await readFile(path, "utf8")])),
    ["samples/CHECKLIST.md", await readFile("samples/CHECKLIST.md", "utf8")],
    ["samples/LAUNCH.md", await readFile("samples/LAUNCH.md", "utf8")],
    ["samples/MEETING.md", await readFile("samples/MEETING.md", "utf8")],
    ["samples/INDENTED.md", await readFile("samples/INDENTED.md", "utf8")],
    ["samples/SUBTASKS.md", await readFile("samples/SUBTASKS.md", "utf8")],
    ["samples/guide.md", await readFile("samples/guide.md", "utf8")],
    ["samples/CHANGE.txt", await readFile("samples/CHANGE.txt", "utf8")],
    ["samples/FRIDAY.md", await readFile("samples/FRIDAY.md", "utf8")],
    ["samples/MONDAY.md", await readFile("samples/MONDAY.md", "utf8")],
    ["samples/MONDAY-JO.md", await readFile("samples/MONDAY-JO.md", "utf8")],
    ["samples/BEFORE.md", await readFile("samples/BEFORE.md", "utf8")],
    ["samples/DRAFT.md", await readFile("samples/DRAFT.md", "utf8")],
    ["samples/BUILD.md", await readFile("samples/BUILD.md", "utf8")],
    ["samples/UNDERLINE.md", await readFile("samples/UNDERLINE.md", "utf8")],
    ["samples/PLAN.md", await readFile("samples/PLAN.md", "utf8")],
    ["samples/EDITED.md", await readFile("samples/EDITED.md", "utf8")],
    ["samples/LATEST.md", await readFile("samples/LATEST.md", "utf8")],
    ["samples/REBUILT.md", await readFile("samples/REBUILT.md", "utf8")],
    ["samples/RELEASE.md", await readFile("samples/RELEASE.md", "utf8")],
    ["samples/CHECKED.md", await readFile("samples/CHECKED.md", "utf8")],
    ["samples/UPDATED.md", await readFile("samples/UPDATED.md", "utf8")],
    ["README.md", await readFile("scripts/offline.md", "utf8")],
  ]);
  await packDownload(name, files, tests);
}
