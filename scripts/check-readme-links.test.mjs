import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { checkReadmeLinks } from "./check-readme-links.mjs";

test("the project ZIP omits the build script even when it exists in the checkout", () => {
  const files = new Set(["README.md", "scripts/check-plan.mjs"]);
  assert.throws(
    () => checkReadmeLinks("See [the build script](scripts/prepare-offline.mjs).", files),
    /missing archive file: scripts\/prepare-offline\.mjs/,
  );
  checkReadmeLinks([
    "[Read the build script](https://github.com/veniameen/gotipe-react-markdown-example/blob/main/scripts/prepare-offline.mjs)",
    "[Open the checker](./scripts/check-plan.mjs) or [read the result](#read-the-result).",
    "Example text: `[the guide](./guide.md)`.",
    "```md\n- [ ] Read [the build](./build.md).\n```",
  ].join("\n\n"), files);
});

test("nested and reference links resolve against the files in each download", () => {
  const text = '- [Sample](samples/PLAN.md#edit) and [copy][edit]\n\n[edit]: <samples/my copy.md> "Edit"';
  const files = new Map([["samples/PLAN.md", ""], ["samples/my copy.md", ""]]);
  checkReadmeLinks(text, files);
  for (const name of files.keys()) {
    const incomplete = new Map(files);
    incomplete.delete(name);
    assert.throws(() => checkReadmeLinks(text, incomplete), { message: "README.md links to missing archive file: " + name });
  }
});

test("the first Git example in both guides requires the intended checkbox", async () => {
  const recipes = await Promise.all(["../README.md", "./offline.md"].map(async (path) => {
    const guide = await readFile(new URL(path, import.meta.url), "utf8");
    const section = guide.split(/^#{2,3} Check a change against Git$/m)[1];
    assert.ok(section, path);
    const command = section.match(/```sh\n([\s\S]*?)\n```/)?.[1];
    assert.match(command, /set -o pipefail/);
    assert.match(command, /cat-file blob "HEAD:PLAN\.md" \|/);
    assert.match(command, /--stdin --expect "PLAN\.md" --check 5 --summary/);
    return command;
  }));
  assert.equal(recipes[0], recipes[1]);
});

test("the checker offers an offline edit beside the terminal check", async () => {
  const zip = "https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip";
  const [readme, offline] = await Promise.all(["../README.md", "./offline.md"].map(
    path => readFile(new URL(path, import.meta.url), "utf8"),
  ));
  for (const heading of ["## Check your own Markdown plan", "### Check AGENTS.md or SKILL.md"]) {
    const intro = readme.split(heading + "\n")[1]?.split("```sh")[0];
    assert.ok(intro?.includes("](" + zip + ")") && intro.includes("](" + zip + ".sha256)"));
    assert.ok(intro.includes("Open.html") && intro.includes("Node.js"));
  }
  const first = offline.split("## Check a save in the terminal")[0];
  assert.ok(first.includes("](Open.html)") && first.includes("plan-copy.md"));
  assert.ok(first.includes("https://github.com/veniameen/gotipe/issues/2"));
  assert.throws(() => checkReadmeLinks(first, new Set()), /missing archive file: Open.html/);
});

test("the one-word permalink starts with a runnable example and leads to a private file check", async () => {
  for (const path of ["../README.md", "./offline.md"]) {
    const guide = await readFile(new URL(path, import.meta.url), "utf8");
    const [, section] = guide.split(/^#{2,3} Check one word in your draft$/m);
    assert.ok(section, path);
    const instructions = section.split(/^#{2,3} /m)[0];
    const intro = instructions.split("```sh")[0];
    if (path === "../README.md") {
      const url = "https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip";
      assert.ok(intro.includes("](" + url + ")") && intro.includes("](" + url + ".sha256)"));
      assert.match(intro, /Node\.js 22, 24 or 26/);
      assert.match(intro, /gotipe-markdown-check` folder/);
    }
    const commands = [...instructions.matchAll(/```sh\n([^\n]+)\n```/g)].map(([, line]) => line);
    assert.deepEqual(commands, [
      "node scripts/check-plan.mjs samples/FRIDAY.md --expect samples/MONDAY.md --one-word",
      "node scripts/check-plan.mjs samples/FRIDAY.md --expect samples/MONDAY-JO.md --one-word",
      "node scripts/check-plan.mjs samples/FRIDAY.md --expect samples/MONDAY.md --word-plan samples/CHANGE.txt",
      'node scripts/check-plan.mjs "../ORIGINAL.md" --expect "../note-copy.md" --word-plan samples/CHANGE.txt --saved "../REOPENED.md" --summary',
      'node scripts/check-plan.mjs "../CURRENT.md" --expect "../EXPECTED.md" --one-word',
    ]);
    assert.ok(instructions.includes("PASS planned word on line 1") && instructions.includes("](samples/CHANGE.txt)"));
    assert.ok(instructions.includes("PASS one word on line 1") && instructions.includes("SKIP edit"));
    assert.ok(instructions.includes("](#did-the-edit-survive-a-rebuild)") && guide.includes(" Did the edit survive a rebuild?"));
    assert.ok(instructions.includes("](https://github.com/veniameen/gotipe/issues/2)") && instructions.includes("public"));
    assert.ok(instructions.includes("](https://bsky.app/profile/veniameen.bsky.social/post/3n5p3hp744s2t)"), path);
    assert.ok(!instructions.includes("](https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i)"), path);
    assert.match(instructions, /sign in/i);
    assert.match(instructions, /sample or your own file/);
    assert.match(instructions, /document text and terminal output private/);
  }
});

test("the first screen and both downloads offer a public reply without a GitHub account", async () => {
  const post = "https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i";
  const demo = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const section = demo.split('id="root"')[1].split('React guide')[0];
  const link = 'href="' + post + '" target="_blank" rel="noopener noreferrer"';
  assert.equal(section.split(link).length, 2);
  assert.match(section, /Reports are public/);
  assert.match(section, /sign in/i);
  for (const path of ["../README.md", "./offline.md"]) {
    const guide = await readFile(new URL(path, import.meta.url), "utf8");
    const start = guide.split("\n## ")[path === "../README.md" ? 0 : 1];
    assert.ok(start.includes("](" + post + ")"), path);
    assert.match(start, /public/i);
    assert.match(start, /sign in/i);
  }
});

test("the public React page and both guides run the same offline timestamp comparison", async () => {
  const read = path => readFile(new URL(path, import.meta.url), "utf8");
  const demo = await read("../index.html");
  const jump = 'href="#check-a-rebuild"';
  assert.equal(demo.split(jump).length, 2);
  assert.ok(demo.indexOf(jump) < demo.indexOf('id="root"'));
  const [, section] = demo.split('id="check-a-rebuild"');
  assert.ok(section);
  const zip = "https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip";
  assert.ok(section.includes('href="' + zip + '" download'));
  assert.ok(section.includes('href="' + zip + '.sha256"'));
  assert.match(section, /Node\.js 22, 24 or 26/);
  assert.match(section, /REVIEW saved file/);
  const thread = "https://github.com/veniameen/gotipe/issues/2";
  const word = "https://bsky.app/profile/veniameen.bsky.social/post/3n5p3hp744s2t";
  const plan = "https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i";
  const separate = ' target="_blank" rel="noopener noreferrer"';
  for (const url of [thread, word]) {
    const link = 'href="' + url + '"' + separate;
    assert.equal(section.split(link).length, 2, url);
  }
  assert.ok(!section.includes('href="#feedback"') && !section.includes(plan));
  function checkNotice(text) {
    assert.match(text, /sample or your own file/);
    assert.match(text, /sign in/i);
    assert.match(text, /Reports are public[.]/);
    assert.match(text, /file names, paths, document text and terminal output/);
  }
  checkNotice(section.replace(/\s+/g, " "));
  assert.ok(demo.includes('id="feedback"') && demo.includes("a sample or your own file"));
  const pair = "node scripts/check-plan.mjs samples/BEFORE.md --expect samples/DRAFT.md --one-word";
  const expected = [pair + " --summary", pair + " --saved samples/BUILD.md --summary"];
  assert.deepEqual([...section.matchAll(/<pre><code>([^<]+)<\/code><\/pre>/g)].map(m => m[1]), expected);
  for (const file of ["../README.md", "./offline.md"]) {
    const guide = await read(file);
    const example = guide.split(/^#{2,3} Catch an extra second after a rebuild$/m)[1]?.split(/^#{2,3} /m)[0];
    assert.ok(example, file);
    const early = pair.replace("samples/DRAFT.md", "samples/BUILD.md") + " --summary";
    const commands = [...example.matchAll(/```sh\n([^\n]+)\n```/g)].map(m => m[1]);
    const restored = pair.replace("samples/DRAFT.md", "samples/BUILD.md") + " --saved samples/DRAFT.md --summary";
    assert.deepEqual(commands, [...expected, early, restored]);
    for (const url of [thread, word]) assert.equal(example.split("](" + url + ")").length, 2, file);
    assert.ok(!example.includes(plan), file);
    assert.match(example, /saved YAML header matches the original/i);
    assert.match(example, /saved body matches the draft/i);
    checkNotice(example.replace(/\s+/g, " "));
    assert.ok(example.includes("The YAML header already differs in the draft."));
    for (const name of ["BEFORE", "DRAFT", "BUILD"]) assert.ok(example.includes("](samples/" + name + ".md)"));
    assert.match(example, /REVIEW saved file/);
    assert.match(example, /SKIP edit/);
  }
});

test("the file editor and the two-note template have separate local setup paths", async () => {
  const guide = await readFile(new URL("../README.md", import.meta.url), "utf8");
  const intro = guide.split(/^## /m)[0];
  const base = "https://veniameen.github.io/gotipe-react-markdown-example/";
  const routes = [
    ["Run the file editor locally", "starters/gotipe-vite-react.zip", "cd gotipe-vite-react\nnpm install\nnpm run markdown"],
    ["Run it locally", "gotipe-react-autosave.zip", "npm ci --ignore-scripts\nnpm run dev"],
  ];
  for (const [heading, archive, commands] of routes) {
    const anchor = heading.toLowerCase().replaceAll(" ", "-");
    assert.ok(intro.includes("](#" + anchor + ")"), anchor);
    const section = guide.split("\n## " + heading + "\n")[1]?.split(/^## /m)[0];
    assert.ok(section, heading);
    for (const suffix of ["", ".sha256"]) {
      assert.ok(section.includes("](" + base + archive + suffix + ")"), archive + suffix);
    }
    assert.equal(section.match(/```sh\n([\s\S]*?)\n```/)?.[1], commands, heading);
  }
});

test("the Notes example owns its state and save callback on the client", async () => {
  const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");
  const section = readme.split("## Use MarkdownFile in your React app\n")[1]?.split("\n### ")[0];
  const notes = section?.match(/```tsx\n([\s\S]*?)\n```/)?.[1];
  assert.ok(notes?.startsWith('"use client";\n'), "Notes.tsx must work under a Next.js server page");
  assert.match(notes, /import \{ MarkdownFile \} from "\.\/MarkdownFile";/);
  assert.match(notes, /export function Notes\(/);
});

test("the standalone file keeps its client directive and the complete project notice", async () => {
  const source = await readFile(new URL("../src/MarkdownFile.tsx", import.meta.url), "utf8");
  const license = await readFile(new URL("../LICENSE-MIT", import.meta.url), "utf8");
  assert.ok(source.startsWith('"use client";\n\n/*!\n' + license.trimEnd() + '\n*/\n'));
  assert.equal(source.split(license.trimEnd()).length, 2);
});
