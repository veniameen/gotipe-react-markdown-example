// The public site and the downloadable editor share one build.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { editor as address, pageMetadata } from "../pages/metadata.mjs";
import { constants } from "node:fs";
import { archiveEditor, archiveLinkedNotes, archiveLocalNote } from "./archive.mjs";

const source = "file-editor";
const target = "dist/editor";
const read = (file) => readFile(file, "utf8");
const plain = async (path) => {
  const stat = await lstat(path);
  assert(stat.isFile() && stat.nlink === 1, path);
};

const href = 'href="' + address + '" target="_blank" rel="noopener noreferrer"';
assert((await read("dist/index.html")).includes(href));
assert((await read("README.md")).includes("](" + address + ")"));
assert((await read(".react-source/examples/vite-react/src/main.tsx")).includes('has("markdown")'));
assert.equal(await read(join(source, "LICENSE-MIT")), await read("LICENSE-MIT"));
// The downloadable starter stays untouched. The file editor adds two actions and a local input.
const patch = await read(".github/ready-editor/file-actions.patch");
const ids = patch.match(/^index ([a-f0-9]{40})[.][.]([a-f0-9]{40}) 100644$/m);
assert.ok(ids, "Expected full Git object IDs for the file commands");
const blob = (file) => execFileSync("git", ["hash-object", "--no-filters", file], { encoding: "utf8" }).trim();
assert.equal(blob(".react-source/examples/vite-react/src/markdown-file.tsx"), ids[1]);
assert.equal(blob(join(source, "src/markdown-file.tsx")), ids[2]);
execFileSync("git", ["apply", "--no-index", "--check", "--reverse", "--directory=file-editor/src", ".github/ready-editor/file-actions.patch"]);

const built = join(source, "dist");
assert((await lstat(built)).isDirectory());
assert((await lstat(join(built, "assets"))).isDirectory());
assert.deepEqual((await readdir(built)).sort(), ["assets", "index.html", "licenses.txt"]);
await plain(join(built, "index.html"));
const html = await read(join(built, "index.html"));
const assets = (await readdir(join(built, "assets"))).sort();
const kinds = assets.map((file) => file.replace(/-[\w-]+\./, ".")).sort();
assert.deepEqual(kinds, ["index.css", "index.js", "ru.js"]);
for (const name of assets) {
  assert.match(name, /^(?:index|ru)-[\w-]+\.(?:css|js)$/);
  await plain(join(built, "assets", name));
  if (name.startsWith("index-")) assert(html.includes('"./assets/' + name + '"'));
}
await plain(join(built, "licenses.txt"));
const notices = await read(join(built, "licenses.txt"));
for (const name of ["@gotipe/markdown", "@gotipe/theme", "@gotipe/block-editor", "react-dom", "vite"]) {
  assert(notices.includes(name + "@"), name);
}
const referrer = '<meta name="referrer" content="no-referrer">';
assert.equal(html.split(referrer).length, 2);
assert(html.indexOf("Content-Security-Policy") > 0);
assert(html.indexOf("Content-Security-Policy") < html.indexOf("<script"));
assert(html.includes("connect-src 'none'") && html.includes("img-src data: blob:"));
const metadata = await pageMetadata("editor", html);
const document = html.replace(referrer, referrer + "\n    " + metadata);
await mkdir(target);
await mkdir(join(target, "assets"));
for (const name of assets) {
  await copyFile(join(built, "assets", name), join(target, "assets", name), constants.COPYFILE_EXCL);
}
await writeFile(join(target, "index.html"), document, { flag: "wx" });
await writeFile(join(target, "licenses.txt"), notices, { flag: "wx" });
await archiveEditor();
await archiveLocalNote();
await archiveLinkedNotes();
