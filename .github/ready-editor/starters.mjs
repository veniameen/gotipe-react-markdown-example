// Build both starter ZIPs from the same Git commit as the hosted React editor.
// Only committed, reviewed paths belong in the download, even after npm install.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { editor } from "../pages/metadata.mjs";

const shared = [".gitignore", "AGENTS.md", "README.md", "package.json", "tsconfig.json"];
const projects = {
  "vite-react": [
    "index.html", "src/editor.tsx", "src/main.tsx", "src/markdown-file.tsx",
    "src/styles.css", "tsconfig.app.json", "tsconfig.node.json", "vite.config.ts",
  ],
  nextjs: [
    ".stackblitzrc", "app/draft/draft-editor.tsx", "app/draft/page.tsx", "app/globals.css",
    "app/layout.tsx", "app/page.tsx", "components/editor.tsx",
  ],
};
const git = (...args) => execFileSync("git", ["-C", ".react-source", ...args], {
  env: { ...process.env, TZ: "UTC" },
});
const license = git("show", "HEAD:LICENSE-MIT").toString();
assert.match(license, /^MIT License\r?\n/);
const timestamp = git("show", "-s", "--format=%cI", "HEAD").toString().trim();
const output = "dist/starters";
await mkdir(output);

for (const [name, files] of Object.entries(projects)) {
  const tree = `HEAD:examples/${name}`;
  const paths = git("ls-tree", "-rz", tree).toString().split("\0").filter(Boolean);
  const names = paths.map((row) => {
    const match = /^100644 blob [a-f0-9]+\t(.+)$/.exec(row);
    assert(match, `Unexpected entry in ${name}: ${row}`);
    return match[1];
  });
  assert.deepEqual(names.sort(), [...shared, ...files].sort());
  const manifest = JSON.parse(git("show", `HEAD:examples/${name}/package.json`).toString());
  assert.equal(manifest.license, "MIT");
  if (name === "vite-react") {
    assert.match(manifest.scripts.markdown, /\?markdown/);
    const readme = git("show", tree + "/README.md").toString();
    assert(readme.includes(`](${editor})`), "Vite README must link to the hosted file editor");
  }

  const root = `gotipe-${name}`;
  const file = `${root}.zip`;
  const zip = git("archive", "--format=zip", `--prefix=${root}/`, `--mtime=${timestamp}`,
    `--add-virtual-file=${root}/LICENSE-MIT:${license}`, tree);
  const digest = createHash("sha256").update(zip).digest("hex");
  await writeFile(`${output}/${file}`, zip, { flag: "wx" });
  await writeFile(`${output}/${file}.sha256`, `${digest}  ${file}\n`, { flag: "wx" });
  console.log(`${file}  ${digest}`);
}
