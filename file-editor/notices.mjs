// Keep the runtime licenses and the Markdown codec's bundled third-party notices together.
import assert from "node:assert/strict";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const read = (file) => readFile(file, "utf8");
const notices = ["GoTipe React example", await read("LICENSE-MIT")];
const { packages } = JSON.parse(await read("package-lock.json"));
for (const [folder, locked] of Object.entries(packages)) {
  if (!folder || (locked.dev && folder !== "node_modules/vite")) continue;
  assert.match(folder, /^node_modules\/(?:@[\w-]+\/)?[\w-]+$/);
  const root = folder;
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

await writeFile("dist/licenses.txt", notices.join("\n\n"), { flag: "wx" });
