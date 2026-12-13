import assert from "node:assert/strict";
import { lstat, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Only the Pages build uses this base path and tagged guide link.
const base = "/gotipe-react-markdown-example/";
const guide = "https://gotipe.com/docs/frameworks/react/";
const section = "#run-a-react-markdown-editor-in-vite";
const tags = "?utm_source=github_pages&amp;utm_medium=referral&amp;utm_campaign=react_markdown_example";
const index = "dist/index.html";

assert((await lstat("dist")).isDirectory());
assert.deepEqual((await readdir("dist")).sort(), ["assets", "index.html"]);
assert((await lstat(index)).isFile());
assert.equal((await lstat(index)).nlink, 1);
assert((await lstat("dist/assets")).isDirectory());

const assets = await readdir("dist/assets", { withFileTypes: true });
for (const file of assets) {
  assert(file.isFile() && /^(core|index)-[\w-]+\.js$/.test(file.name), file.name);
  assert.equal((await lstat(join("dist/assets", file.name))).nlink, 1);
}

const html = await readFile(index, "utf8");
const sources = Array.from(html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g), (match) => match[1]);
const entry = assets.filter((file) => file.name.startsWith("index-"));
assert.equal(entry.length, 1);
assert.deepEqual(sources, [base + "assets/" + entry[0].name]);
assert.equal(html.split(guide + section).length, 2);
assert.equal(html.split("</head>").length, 2);

const notices = ["GoTipe example", await readFile("LICENSE-MIT", "utf8")];
const { packages } = JSON.parse(await readFile("package-lock.json", "utf8"));
for (const [folder, dependency] of Object.entries(packages)) {
  if (!folder || dependency.dev) continue;
  assert.match(folder, /^node_modules\/(?:@[\w-]+\/)?[\w-]+$/);
  const pkg = JSON.parse(await readFile(join(folder, "package.json"), "utf8"));
  assert.equal(pkg.version, dependency.version);
  notices.push(pkg.name + " " + pkg.version, await readFile(join(folder, "LICENSE"), "utf8"));
}

const title = "React%20Vite%20Markdown%20round%20trip";
assert.equal(html.split(title).length, 2);
const hosted = html
  .replace(title, "React%20Markdown%20on%20GitHub%20Pages")
  .replace(guide + section, guide + tags + section)
  .replace("  </head>", [
    '    <meta name="description" content="Try a React Markdown editor in your browser. Edit two notes and check the saved YAML front matter, bold text and CRLF or LF line endings." />',
    '    <link rel="canonical" href="https://veniameen.github.io' + base + '" />',
    '    <link rel="license" href="licenses.txt" />',
    "  </head>",
  ].join("\n"));
await writeFile("dist/licenses.txt", notices.join("\n\n"), { flag: "wx" });
await writeFile(index, hosted);
