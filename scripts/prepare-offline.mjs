import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { build } from "vite";
import { checkReadmeLinks } from "./check-readme-links.mjs";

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

async function notices() {
  const { packages } = JSON.parse(await readFile("package-lock.json", "utf8"));
  const text = ["GoTipe example", await readFile("LICENSE-MIT", "utf8")];
  for (const pkg of ["@gotipe/core", "@gotipe/markdown", "rolldown"]) {
    const dir = "node_modules/" + pkg;
    const { name, version } = JSON.parse(await readFile(dir + "/package.json", "utf8"));
    assert.equal(name, pkg);
    assert.equal(version, packages[dir].version);
    text.push(name + " " + version, await readFile(dir + "/LICENSE", "utf8"));
  }
  for (const path of [
    "@gotipe/markdown/THIRD_PARTY_NOTICES.md",
    "@gotipe/markdown/licenses/named-entities-Python-LICENSE.txt",
    "rolldown/THIRD-PARTY-LICENSE",
  ]) text.push(path, await readFile("node_modules/" + path, "utf8"));
  return text.join("\n\n");
}

export async function prepareOffline() {
  const tmp = await mkdtemp(join(tmpdir(), "gotipe-offline-"));
  try {
    const files = new Map([
      [entry, await bundle()],
      ...await Promise.all(tests.map(async (path) => [path, await readFile(path, "utf8")])),
      ["samples/CHECKLIST.md", await readFile("samples/CHECKLIST.md", "utf8")],
      ["samples/LAUNCH.md", await readFile("samples/LAUNCH.md", "utf8")],
      ["samples/MEETING.md", await readFile("samples/MEETING.md", "utf8")],
      ["samples/INDENTED.md", await readFile("samples/INDENTED.md", "utf8")],
      ["samples/SUBTASKS.md", await readFile("samples/SUBTASKS.md", "utf8")],
      ["samples/guide.md", await readFile("samples/guide.md", "utf8")],
      ["samples/PLAN.md", await readFile("samples/PLAN.md", "utf8")],
      ["samples/EDITED.md", await readFile("samples/EDITED.md", "utf8")],
      ["samples/LATEST.md", await readFile("samples/LATEST.md", "utf8")],
      ["samples/RELEASE.md", await readFile("samples/RELEASE.md", "utf8")],
      ["samples/CHECKED.md", await readFile("samples/CHECKED.md", "utf8")],
      ["samples/UPDATED.md", await readFile("samples/UPDATED.md", "utf8")],
      ["README.md", await readFile("scripts/offline.md", "utf8")],
      ["NOTICES.txt", await notices()],
    ]);
    await mkdir(join(tmp, name, "scripts"), { recursive: true });
    await mkdir(join(tmp, name, "samples"));
    const paths = [];
    for (const [file, text] of files) {
      const path = name + "/" + file;
      paths.push(path);
      await writeFile(join(tmp, path), text, { flag: "wx", mode: 0o644 });
      await utimes(join(tmp, path), 946684800, 946684800);
    }
    const filename = name + ".zip";
    execFileSync("zip", ["-Xq", filename, ...paths], {
      cwd: tmp, env: { PATH: process.env.PATH, TZ: "UTC", COPYFILE_DISABLE: "1" },
    });
    const zip = join(tmp, filename);
    const entries = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).trimEnd().split("\n");
    assert.deepEqual(entries, paths);
    const extracted = join(tmp, "verify");
    execFileSync("unzip", ["-q", zip, "-d", extracted]);
    const cwd = join(extracted, name);
    for (const [file, text] of files) assert.equal(await readFile(join(cwd, file), "utf8"), text);
    checkReadmeLinks(files.get("README.md"), files);
    // Run the same suite from the extracted download, outside the installed project.
    execFileSync(process.execPath, ["--test", ...tests], { cwd, stdio: "inherit" });
    const bytes = await readFile(zip);
    const sha = createHash("sha256").update(bytes).digest("hex");
    await writeFile("dist/" + filename, bytes, { flag: "wx" });
    await writeFile("dist/" + filename + ".sha256", sha + "  " + filename + "\n", { flag: "wx" });
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
