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
