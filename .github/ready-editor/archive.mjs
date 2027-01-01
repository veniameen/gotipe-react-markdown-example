import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmod, link, lstat, mkdir, mkdtemp, readFile, readdir, rm, unlink, utimes, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const source = "file-editor/dist";
const folder = "gotipe-file-editor";

async function editorFiles() {
  for (const dir of ["file-editor", source, source + "/assets"]) {
    assert((await lstat(dir)).isDirectory(), dir);
  }
  assert.deepEqual((await readdir(source)).sort(), ["assets", "index.html", "licenses.txt"]);
  const assets = (await readdir(source + "/assets")).sort();
  const types = assets.map((name) => {
    const match = /^(index|ru)-[\w-]+\.(css|js)$/.exec(name);
    assert(match, name);
    return match[1] + "." + match[2];
  });
  assert.deepEqual(types.sort(), ["index.css", "index.js", "ru.js"]);
  const files = new Map();
  for (const name of ["index.html", "licenses.txt", ...assets.map((asset) => "assets/" + asset)]) {
    const path = join(source, name);
    const stat = await lstat(path);
    assert(stat.isFile() && stat.nlink === 1 && stat.size > 0, path);
    files.set(join(folder, name), await readFile(path));
  }
  const html = files.get(folder + "/index.html").toString();
  assert.doesNotMatch(html, /github\.io|\bcanonical\b|\bog:|\btwitter:/i);
  for (const name of assets) {
    if (name.startsWith("index-")) assert(html.includes('"./assets/' + name + '"'), name);
  }
  return files;
}

export async function archiveEditor() {
  await writeArchive(folder + ".zip", await editorFiles());
}

async function sourceBytes(path) {
  const stat = await lstat(path);
  assert(stat.isFile() && stat.nlink === 1 && stat.size > 0, path);
  return readFile(path);
}

export async function archiveLinkedNotes() {
  const root = "gotipe-linked-notes";
  const files = new Map();
  assert((await lstat("samples")).isDirectory());
  for (const name of ["SIGNOFF.md", "RUNBOOK.md"]) {
    files.set(join(root, name), await sourceBytes(join("samples", name)));
  }
  await writeArchive(root + ".zip", files);
}

export async function archiveLocalNote() {
  const root = "gotipe-local-note";
  const files = new Map();
  for (const [file, bytes] of await editorFiles()) {
    files.set(join(root, "editor", file.slice(folder.length + 1)), bytes);
  }
  for (const name of ["open-note.mjs", "task.json", "README.md", "LICENSE-MIT"]) {
    const sourcePath = name === "LICENSE-MIT" ? name : join("local-note", name);
    files.set(join(root, name), await sourceBytes(sourcePath));
  }
  await writeArchive(root + ".zip", files);
}

async function writeArchive(filename, files) {
  assert((await lstat("dist")).isDirectory());
  // Stage on the destination filesystem so link() publishes complete files exclusively.
  const cwd = await mkdtemp("dist/.editor-");
  try {
    for (const [name, bytes] of files) {
      const path = join(cwd, name);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, bytes, { flag: "wx" });
      await chmod(path, 0o644);
      await utimes(path, 946684800, 946684800);
    }
    const env = { PATH: process.env.PATH, TZ: "UTC", COPYFILE_DISABLE: "1" };
    const paths = [...files.keys()];
    execFileSync("zip", ["-Xq", filename, ...paths], { cwd, env });
    const listing = execFileSync("unzip", ["-Z1", filename], { cwd, env, encoding: "utf8" });
    assert.equal(listing, paths.join("\n") + "\n");
    execFileSync("unzip", ["-q", filename, "-d", "verify"], { cwd, env });
    for (const [path, bytes] of files) {
      assert.deepEqual(await readFile(join(cwd, "verify", path)), bytes);
    }
    const zip = join(cwd, filename);
    const digest = createHash("sha256").update(await readFile(zip)).digest("hex");
    await writeFile(zip + ".sha256", digest + "  " + filename + "\n", { flag: "wx" });
    const output = join("dist", filename);
    await link(zip, output);
    try {
      await link(zip + ".sha256", output + ".sha256");
    } catch (error) {
      await unlink(output);
      throw error;
    }
  } finally {
    await rm(cwd, { force: true, recursive: true });
  }
}
