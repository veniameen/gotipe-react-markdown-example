// Publish only Vite's output from the pinned React starter, never its checkout.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { editor as address, pageMetadata } from "../pages/metadata.mjs";
import { constants } from "node:fs";

const source = ".react-source/hosted";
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
assert.equal(await read(join(source, "src/main.tsx")), await read(".github/ready-editor/file-entry.tsx"));
assert.equal(await read(join(source, "src/file-actions.css")), await read(".github/ready-editor/file-actions.css"));
// Verify both sides of the hosted-only change, including the unmodified starter.
const patch = await read(".github/ready-editor/file-actions.patch");
const ids = patch.match(/^index ([a-f0-9]{40})[.][.]([a-f0-9]{40}) 100644$/m);
assert.ok(ids, "Expected full Git object IDs for the file commands");
const blob = (file) => execFileSync("git", ["hash-object", "--no-filters", file], { encoding: "utf8" }).trim();
assert.equal(blob(".react-source/examples/vite-react/src/markdown-file.tsx"), ids[1]);
assert.equal(blob(join(source, "src/markdown-file.tsx")), ids[2]);
assert.equal(await read(join(source, "package-lock.json")), await read(".github/ready-editor/package-lock.json"));

const built = join(source, "dist");
assert((await lstat(built)).isDirectory());
assert((await lstat(join(built, "assets"))).isDirectory());
assert.deepEqual((await readdir(built)).sort(), ["assets", "index.html"]);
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
const notices = ["GoTipe React example", await read("LICENSE-MIT")];
const { packages } = JSON.parse(await read(join(source, "package-lock.json")));
for (const [folder, locked] of Object.entries(packages)) {
  if (!folder || (locked.dev && folder !== "node_modules/vite")) continue;
  assert.match(folder, /^node_modules\/(?:@[\w-]+\/)?[\w-]+$/);
  const root = join(source, folder);
  const pkg = JSON.parse(await read(join(root, "package.json")));
  assert.equal(pkg.version, locked.version);
  assert.equal(pkg.license, "MIT");
  const files = [pkg.name === "vite" ? "LICENSE.md" : "LICENSE"];
  if (pkg.name === "@gotipe/markdown") {
    files.push("THIRD_PARTY_NOTICES.md");
    for (const entry of await readdir(join(root, "licenses"), { withFileTypes: true, recursive: true })) {
      if (entry.isFile()) files.push(join(entry.parentPath, entry.name).slice(root.length + 1));
    }
  }
  for (const path of files.sort()) {
    notices.push(pkg.name + "@" + pkg.version + " / " + path, await read(join(root, path)));
  }
}

const policy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src data: blob:", "font-src 'self'", "connect-src 'none'", "base-uri 'none'",
  "object-src 'none'", "form-action 'none'", "frame-src 'none'",
].join("; ");
const titled = html.replace("<title>GoTipe editor</title>", "<title>Edit a Markdown file in React · GoTipe</title>");
const meta = [
  '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
  '<meta name="referrer" content="no-referrer">',
  await pageMetadata("editor", titled),
].join("\n    ");
const charset = '<meta charset="UTF-8" />';
assert.equal(html.split(charset).length, 2);
assert(html.indexOf(charset) < html.indexOf("<script"));
const document = titled.replace(charset, charset + "\n    " + meta);
await mkdir(target);
await mkdir(join(target, "assets"));
for (const name of assets) {
  await copyFile(join(built, "assets", name), join(target, "assets", name), constants.COPYFILE_EXCL);
}
await writeFile(join(target, "index.html"), document, { flag: "wx" });
await writeFile(join(target, "licenses.txt"), notices.join("\n\n"), { flag: "wx" });
