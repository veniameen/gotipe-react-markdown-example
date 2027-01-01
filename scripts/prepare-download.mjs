import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, readFile, writeFile } from "node:fs/promises";
import { checkReadmeLinks } from "./check-readme-links.mjs";

const files = [
  ".gitattributes",
  ".gitignore",
  "LICENSE-MIT",
  "README.md",
  "browser/README.md",
  "browser/task-copy.mjs",
  "browser/task-copy.d.mts",
  "browser/task-copy.test.mjs",
  "first-edit.patch",
  "form/MarkdownField.tsx",
  "form/README.md",
  "form/form.test.mjs",
  "form/tsconfig.json",
  ".github/ready-editor/browser/package.json",
  ".github/ready-editor/browser/package-lock.json",
  "index.html",
  "package-lock.json",
  "package.json",
  "samples/CHECKLIST.md",
  "samples/LAUNCH.md",
  "samples/MEETING.md",
  "samples/INDENTED.md",
  "samples/SUBTASKS.md",
  "samples/guide.md",
  "samples/FRIDAY.md",
  "samples/CHANGE.txt",
  "samples/MONDAY.md",
  "samples/MONDAY-JO.md",
  "samples/BEFORE.md",
  "samples/DRAFT.md",
  "samples/BUILD.md",
  "samples/PLAN.md",
  "samples/EDITED.md",
  "samples/LATEST.md",
  "samples/REBUILT.md",
  "samples/RELEASE.md",
  "samples/UNDERLINE.md",
  "samples/HANDOFF.md",
  "samples/RUNBOOK.md",
  "samples/SIGNOFF.md",
  "samples/STAGING.md",
  "samples/CHECKED.md",
  "samples/UPDATED.md",
  "scripts/tab-drafts.test.mjs",
  "scripts/plan-store.mjs",
  "scripts/plan-store.test.mjs",
  "scripts/check-plan.mjs",
  "scripts/check-plan.test.mjs",
  "scripts/plan-input.mjs",
  "scripts/terminal-hints.mjs",
  "scripts/check-task-lines.test.mjs",
  "scripts/plain-text.mjs",
  "scripts/emphasis.mjs",
  "scripts/list-rows.mjs",
  "scripts/check-intent.test.mjs",
  "scripts/check-stdin.test.mjs",
  "scripts/check-subtasks.test.mjs",
  "scripts/check-hints.test.mjs",
  "scripts/check-first.test.mjs",
  "scripts/check-latest.test.mjs",
  "src/App.tsx",
  "src/MarkdownFile.tsx",
  "src/openPlan.ts",
  "src/main.tsx",
  "src/tabDrafts.ts",
  "tsconfig.json",
];

export async function prepareDownload() {
  const name = "gotipe-react-autosave";
  const prefix = `${name}/`;
  const filename = `${name}.zip`;
  // Include only the reviewed sources. A checkout can also contain local drafts and credentials.
  const archive = execFileSync("git", [
    "archive", "--format=zip", `--prefix=${prefix}`, "HEAD", "--", ...files,
  ]);
  const path = `dist/${filename}`;
  await writeFile(path, archive, { flag: "wx" });

  const entries = execFileSync("unzip", ["-Z1", path], { encoding: "utf8" }).trimEnd().split("\n");
  const expected = [
    "", "browser/", "src/", "scripts/", "samples/", "form/",
    ".github/", ".github/ready-editor/", ".github/ready-editor/browser/", ...files,
  ].map((entry) => prefix + entry);
  assert.deepEqual(entries.sort(), expected.sort());
  for (const file of files) {
    assert((await lstat(file)).isFile(), file);
    const bytes = execFileSync("unzip", ["-p", path, prefix + file]);
    assert(bytes.equals(await readFile(file)), `${file} differs from the committed source`);
  }

  checkReadmeLinks(await readFile("README.md", "utf8"), new Set(files));
  checkReadmeLinks(await readFile("form/README.md", "utf8"), new Set(
    files.map((name) => name.startsWith("form/") ? name.slice(5) : "../" + name),
  ));
  const digest = createHash("sha256").update(archive).digest("hex");
  await writeFile(`${path}.sha256`, `${digest}  ${filename}\n`, { flag: "wx" });
}
