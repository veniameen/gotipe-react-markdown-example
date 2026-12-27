import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { build } from "vite";
import { packDownload } from "./pack-download.mjs";

const entry = "browser/task-copy.mjs";
const test = "browser/task-copy.test.mjs";

async function bundle() {
  const result = await build({
    configFile: false,
    envDir: false,
    publicDir: false,
    build: {
      target: "es2022",
      write: false,
      minify: false,
      modulePreload: false,
      lib: { entry, formats: ["es"] },
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  const builds = Array.isArray(result) ? result : [result];
  assert.equal(builds.length, 1);
  const { output } = builds[0];
  assert.equal(output.length, 1);
  const [chunk] = output;
  assert.equal(chunk.type, "chunk");
  assert.equal(chunk.facadeModuleId, resolve(entry));
  assert.deepEqual(chunk.exports, ["openTaskPlan"]);
  assert.deepEqual(chunk.imports, []);
  assert(chunk.dynamicImports.every((name) => name === chunk.fileName));
  const sources = new Set([resolve(entry), resolve("scripts/list-rows.mjs")]);
  for (const id of Object.keys(chunk.modules)) {
    if (id === "\0rolldown/runtime.js" || sources.has(id)) continue;
    assert.match(relative(".", id), /^node_modules\/@gotipe\/(core|markdown)\/dist\/[\w-]+\.js$/);
  }
  assert(!chunk.code.includes(process.cwd()));
  return "// Built from browser/task-copy.mjs. See NOTICES.txt for versions and licenses.\n" + chunk.code;
}

export async function prepareTaskCopy() {
  const files = new Map([
    [entry, await bundle()],
    ["README.md", await readFile("browser/README.md", "utf8")],
  ]);
  for (const file of [
    test, "browser/task-copy.d.mts", "samples/RELEASE.md", "samples/CHECKED.md",
    "samples/CHECKLIST.md", "samples/SUBTASKS.md", "samples/INDENTED.md", "samples/guide.md",
  ]) {
    files.set(file, await readFile(file, "utf8"));
  }
  await packDownload("gotipe-task-copy", files, [test]);
}
