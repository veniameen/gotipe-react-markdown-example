import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { build } from "vite";
import { edit, expected, original } from "../agent-edit/walk.mjs";
import { packDownload } from "../scripts/pack-download.mjs";

const entry = "agent-edit/target.mjs";
const read = path => readFile("agent-edit/" + path, "utf8");

async function bundle() {
  const built = await build({
    configFile: false,
    envDir: false,
    publicDir: false,
    ssr: { noExternal: true },
    build: {
      ssr: entry,
      target: "node24",
      minify: false,
      write: false,
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  assert.equal(built.output.length, 1);
  const [chunk] = built.output;
  assert.equal(chunk.type, "chunk");
  assert.equal(chunk.facadeModuleId, resolve(entry));
  assert.deepEqual(chunk.exports, ["checkTarget"]);
  assert.deepEqual(chunk.imports, []);
  assert(chunk.dynamicImports.every(id => id === chunk.fileName));
  const pkg = "node_modules/@gotipe/";
  for (const id of Object.keys(chunk.modules)) {
    if (id === "\0rolldown/runtime.js" || id === resolve(entry)) continue;
    assert.match(relative(".", id), /^agent-edit\/node_modules\/@gotipe\/(core|markdown|suggestions)\/dist\/[\w-]+\.js$/);
  }
  assert(!chunk.code.includes(process.cwd()));
  const { packages } = JSON.parse(await read("package-lock.json"));
  for (const name of ["markdown", "core", "suggestions"]) {
    const dir = pkg + name;
    const installed = JSON.parse(await read(dir + "/package.json"));
    assert.equal(installed.version, packages[dir].version);
    assert.equal(installed.license, "MIT");
    if (name !== "suggestions") {
      // packDownload includes the root versions of these two packages' notices.
      const root = JSON.parse(await readFile(dir + "/package.json", "utf8"));
      assert.equal(installed.version, root.version);
    }
  }
  return chunk.code;
}

const files = new Map([
  ["target.mjs", await bundle()],
  ["README.md", await read("CHECK.md")],
  ["SUGGESTIONS-LICENSE.txt", await read("node_modules/@gotipe/suggestions/LICENSE")],
  ["walk.md", original],
  ["walk-after.md", expected],
  ["walk-edit.json", JSON.stringify(edit) + "\n"],
]);
for (const name of [
  "check-target.mjs", "target.test.mjs", "walk.mjs", "first.json", "reviewed.json",
  "cases.mjs", "release.md", "returned.md", "with-example.md",
]) files.set(name, await read(name));
await packDownload("gotipe-target-check", files, ["target.test.mjs"]);
