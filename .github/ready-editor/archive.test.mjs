import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { link, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const name = "gotipe-file-editor";
const filename = name + ".zip";
const css = "assets/index-Z_0.css";
const js = "assets/index-A-1.js";
const ru = "assets/ru-x.js";
const html = `<script src="./${js}"></script><link href="./${css}">`;
const fixture = { "index.html": html, "licenses.txt": "MIT\n", [css]: "body {}", [js]: "import('./ru-x.js')", [ru]: "export default 'ru'" };

async function setup(t) {
  const cwd = await mkdtemp(join(tmpdir(), "editor test "));
  t.after(() => rm(cwd, { force: true, recursive: true }));
  const built = join(cwd, "file-editor/dist");
  const out = join(cwd, "dist");
  await mkdir(join(built, "assets"), { recursive: true });
  await mkdir(out);
  for (const [file, text] of Object.entries(fixture)) await writeFile(join(built, file), text);
  // Even the first import runs in the fixture, never in the real checkout.
  const path = new URL("./archive.mjs", import.meta.url).href;
  const load = `const { archiveEditor, archiveLinkedNotes, archiveLocalNote } = await import(${JSON.stringify(path)});`;
  const run = (action = "await archiveEditor();") =>
    execFileSync(process.execPath, ["--input-type=module", "-e", load + action], { cwd, stdio: "pipe" });
  return { cwd, built, out, run };
}

test("import is idle and the reproducible standalone ZIP holds exactly the five original files", async (t) => {
  const { cwd, built, out, run } = await setup(t);
  run("");
  assert.deepEqual(await readdir(out), []);
  run();
  assert.deepEqual((await readdir(out)).sort(), [filename, filename + ".sha256"]);
  const path = join(out, filename);
  const bytes = await readFile(path);
  const sha = createHash("sha256").update(bytes).digest("hex");
  assert.equal(await readFile(path + ".sha256", "utf8"), sha + "  " + filename + "\n");
  const files = Object.keys(fixture).map((file) => name + "/" + file).sort();
  const actual = execFileSync("unzip", ["-Z1", path], { encoding: "utf8" }).trim().split("\n");
  assert.deepEqual(actual.sort(), files);
  execFileSync("unzip", ["-q", path, "-d", cwd]);
  for (const [file, text] of Object.entries(fixture)) {
    assert.equal(await readFile(join(cwd, name, file), "utf8"), text);
  }
  await rm(path);
  await rm(path + ".sha256");
  await utimes(join(built, js), 1234567890, 1234567890);
  run();
  assert.deepEqual(await readFile(path), bytes);
});

for (const existing of [filename, filename + ".sha256"]) {
  test("preserves existing " + existing + " and leaves no partial pair", async (t) => {
    const { out, run } = await setup(t);
    await writeFile(join(out, existing), "keep");
    assert.throws(run, /EEXIST/);
    assert.deepEqual(await readdir(out), [existing]);
    assert.equal(await readFile(join(out, existing), "utf8"), "keep");
  });
}

async function replaceWithLink(path) {
  await rename(path, path + "-original");
  await symlink(path + "-original", path);
}

for (const [label, change] of Object.entries({
  "hidden file": (p) => writeFile(p + "/.env", "private"),
  "source map": (p) => writeFile(p + "/" + js + ".map", "private"),
  "duplicate script": (p) => rename(p + "/" + ru, p + "/assets/index-2.js"),
  "unexpected asset": (p) => rename(p + "/" + ru, p + "/assets/ru.js"),
  "missing license": (p) => rm(p + "/licenses.txt"),
  "empty script": (p) => writeFile(p + "/" + js, ""),
  "hosted metadata": (p) => writeFile(p + "/index.html", html + '<link rel="canonical">'),
  "absolute asset path": (p) => writeFile(p + "/index.html", html.replace("./", "/")),
  "linked source": (_, cwd) => replaceWithLink(join(cwd, "file-editor")),
  "linked build": (p) => replaceWithLink(p),
  "linked output": (_, cwd) => replaceWithLink(join(cwd, "dist")),
  "linked assets": (p, cwd) => rename(p + "/assets", cwd + "/files").then(() => symlink(cwd + "/files", p + "/assets")),
  "linked file": (p, cwd) => rename(p + "/" + js, cwd + "/script").then(() => symlink(cwd + "/script", p + "/" + js)),
  "hard link": (p, cwd) => link(p + "/" + js, cwd + "/script"),
})) {
  test("rejects " + label, async (t) => {
    const { cwd, built, out, run } = await setup(t);
    await change(built, cwd);
    assert.throws(run);
    assert.deepEqual(await readdir(out), []);
  });
}

test("the launcher download includes only the command, task, notices and static editor", async t => {
  const { out, cwd, run } = await setup(t);
  const local = join(cwd, "local-note");
  await mkdir(local);
  const extras = ["open-note.mjs", "task.json", "README.md", "LICENSE-MIT"];
  for (const file of extras) {
    await writeFile(join(file === "LICENSE-MIT" ? cwd : local, file), file);
  }
  await writeFile(join(local, "private.md"), "exclude me");
  const pack = () => run("await archiveLocalNote();");
  pack();
  const target = "gotipe-local-note";
  const path = join(out, target + ".zip");
  const listing = execFileSync("unzip", ["-Z1", path], { encoding: "utf8" }).trim().split("\n");
  const expected = [...Object.keys(fixture).map(file => "editor/" + file), ...extras];
  assert.deepEqual(listing.sort(), expected.map(file => target + "/" + file).sort());
  const bytes = await readFile(path);
  const digest = createHash("sha256").update(bytes).digest("hex");
  assert.equal(await readFile(path + ".sha256", "utf8"), digest + "  " + target + ".zip\n");
  await rm(path);
  await rm(path + ".sha256");
  await replaceWithLink(join(local, "open-note.mjs"));
  assert.throws(pack, /open-note.mjs/);
  assert.deepEqual(await readdir(out), []);
});

test("the linked notes ZIP keeps just the two Markdown files together", async t => {
  const { out, cwd, run } = await setup(t);
  const samples = join(cwd, "samples");
  const names = ["SIGNOFF.md", "RUNBOOK.md"];
  await mkdir(samples);
  for (const file of names) {
    const bytes = await readFile(new URL("../../samples/" + file, import.meta.url));
    await writeFile(join(samples, file), bytes);
  }
  await writeFile(join(samples, "private.md"), "exclude me");
  const pack = () => run("await archiveLinkedNotes();");
  pack();
  const root = "gotipe-linked-notes";
  const path = join(out, root + ".zip");
  const listing = execFileSync("unzip", ["-Z1", path], { encoding: "utf8" }).trim().split("\n");
  assert.deepEqual(listing, names.map(file => root + "/" + file));
  for (const file of names) {
    const bytes = execFileSync("unzip", ["-p", path, root + "/" + file]);
    assert.deepEqual(bytes, await readFile(join(samples, file)));
  }
  const digest = createHash("sha256").update(await readFile(path)).digest("hex");
  assert.equal(await readFile(path + ".sha256", "utf8"), digest + "  " + root + ".zip\n");
  await rm(path);
  await rm(path + ".sha256");
  await replaceWithLink(join(samples, "RUNBOOK.md"));
  assert.throws(pack, /RUNBOOK.md/);
  assert.deepEqual(await readdir(out), []);
});
