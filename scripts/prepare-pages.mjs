import assert from "node:assert/strict";
import { lstat, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { prepareDownload } from "./prepare-download.mjs";
import { prepareOffline } from "./prepare-offline.mjs";
import { prepareTaskCopy } from "./prepare-task-copy.mjs";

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
const issue = "https://github.com/veniameen/gotipe/issues/new?template=";
const plan = guide + "#check-your-own-markdown-plan";
const readme = await readFile("README.md", "utf8");
for (const text of [html.replaceAll("&amp;", "&"), readme]) {
  assert(text.includes(issue + "example_result.yml&title=" + title));
  assert(text.includes(issue + "integration_help.yml&title=React%20Markdown%20file%20saving"));
  assert(text.includes("Reports are public"));
}
assert(html.includes(plan));
const thread = "https://github.com/veniameen/gotipe/issues/2";
const editor = "https://veniameen.github.io/gotipe-vue-headless-example/";
const separate = 'target="_blank" rel="noopener noreferrer"';
const offline = `<a href="${editor}#offline" ${separate}>Get the offline editor</a>`;
assert.equal(html.split(offline).length, 2);
const planReply = "https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i";
const wordReply = "https://bsky.app/profile/veniameen.bsky.social/post/3n5p3hp744s2t";
const parts = html.split('<h2 id="check-a-rebuild">');
assert.equal(parts.length, 2);
for (const [part, reply, other] of [[parts[0], planReply, wordReply], [parts[1], wordReply, planReply]]) {
  for (const url of [thread, reply]) assert.equal(part.split(`href="${url}" ${separate}`).length, 2, url);
  assert(!part.includes(other));
  assert(part.includes("Reports are public."));
}
for (const url of [thread, planReply]) assert(readme.split("\n## ")[0].includes(`(${url})`));

// Keep the project template portable. Only this public demo has a fixed URL and card.
const pageTitle = "Two Markdown notes in React · GoTipe";
const description = "Try a React Markdown editor in your browser. Edit two notes and check the saved YAML front matter, bold text and CRLF or LF line endings.";
const canonical = "https://veniameen.github.io" + base;
const image = "https://gotipe.com/brand/social-preview.png";
const imageAlt = "GoTipe homepage with the headline “Your editor. Your engine. Your rules.”";
assert.equal(html.split("<title>" + pageTitle + "</title>").length, 2);
assert.equal(html.split("  </head>").length, 2);
assert.doesNotMatch(html, /<(?:link|meta)\b[^>]+(?:rel="canonical"|name="description"|property="og:|name="twitter:)/i);
// Both demos share an origin on Pages. Other hosts open the download instructions
// because browsers can ignore the download attribute on a cross-origin HTML link.
const hosted = html
  .replace(offline, [
    `<a href="${editor}Open.html" download="Open.html" ${separate}>Download the offline editor</a>`,
    `(<a href="${editor}Open.html.sha256" ${separate}>SHA-256</a>)`,
  ].join(" "))
  .replace(title, "React%20Markdown%20on%20GitHub%20Pages")
  .replace(guide + section, guide + tags + section)
  .replace("  </head>", [
    '    <meta name="description" content="' + description + '" />',
    '    <link rel="canonical" href="' + canonical + '" />',
    '    <meta property="og:type" content="website" />',
    '    <meta property="og:site_name" content="GoTipe" />',
    '    <meta property="og:title" content="' + pageTitle + '" />',
    '    <meta property="og:description" content="' + description + '" />',
    '    <meta property="og:url" content="' + canonical + '" />',
    '    <meta property="og:image" content="' + image + '" />',
    '    <meta property="og:image:alt" content="' + imageAlt + '" />',
    '    <meta property="og:image:width" content="1200" />',
    '    <meta property="og:image:height" content="630" />',
    '    <meta name="twitter:card" content="summary_large_image" />',
    '    <meta name="twitter:title" content="' + pageTitle + '" />',
    '    <meta name="twitter:description" content="' + description + '" />',
    '    <meta name="twitter:image" content="' + image + '" />',
    '    <meta name="twitter:image:alt" content="' + imageAlt + '" />',
    '    <link rel="license" href="licenses.txt" />',
    "  </head>",
  ].join("\n"));
await writeFile("dist/licenses.txt", notices.join("\n\n"), { flag: "wx" });
await writeFile(index, hosted);
await prepareDownload();
await prepareOffline();
await prepareTaskCopy();
