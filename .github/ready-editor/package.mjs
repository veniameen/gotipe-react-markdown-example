// Publish only Vite's output from the pinned React starter, never its checkout.
import assert from "node:assert/strict";
import { copyFile, lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { constants } from "node:fs";

const source = ".react-source/examples/vite-react";
const target = "dist/editor";
const address = "https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown";
const read = (file) => readFile(file, "utf8");
const plain = async (path) => {
  const stat = await lstat(path);
  assert(stat.isFile() && stat.nlink === 1, path);
};

const href = 'href="' + address + '" target="_blank" rel="noopener noreferrer"';
assert((await read("dist/index.html")).includes(href));
assert((await read("README.md")).includes("](" + address + ")"));
assert((await read(join(source, "src/main.tsx"))).includes('has("markdown")'));
assert.equal(await read(join(source, "package-lock.json")), await read(".github/ready-editor/package-lock.json"));

const built = join(source, "dist");
assert((await lstat(built)).isDirectory());
assert((await lstat(join(built, "assets"))).isDirectory());
assert.deepEqual((await readdir(built)).sort(), ["assets", "index.html"]);
await plain(join(built, "index.html"));
const html = await read(join(built, "index.html"));
const assets = (await readdir(join(built, "assets"))).sort();
const kinds = assets.map((file) => file.replace(/-[\w-]+\./, ".")).sort();
assert.deepEqual(kinds, ["core.js", "index.css", "index.js", "ru.js"]);
for (const name of assets) {
  assert.match(name, /^(?:index|core|ru)-[\w-]+\.(?:css|js)$/);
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
const meta = [
  '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
  '<meta name="referrer" content="no-referrer">',
  '<meta name="description" content="Open an existing Markdown file in the GoTipe React editor. Change a word, save a separate copy and reopen it in the browser.">',
  '<link rel="canonical" href="' + address + '">',
  '<link rel="license" href="./licenses.txt">',
].join("\n    ");
const charset = '<meta charset="UTF-8" />';
assert.equal(html.split(charset).length, 2);
assert(html.indexOf(charset) < html.indexOf("<script"));
const document = html.replace(charset, charset + "\n    " + meta)
  .replace("<title>GoTipe editor</title>", "<title>Edit a Markdown file in React · GoTipe</title>");
await mkdir(target);
await mkdir(join(target, "assets"));
for (const name of assets) {
  await copyFile(join(built, "assets", name), join(target, "assets", name), constants.COPYFILE_EXCL);
}
await writeFile(join(target, "index.html"), document, { flag: "wx" });
await writeFile(join(target, "licenses.txt"), notices.join("\n\n"), { flag: "wx" });
