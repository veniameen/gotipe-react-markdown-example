import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

function pinned(packages, name) {
  const { version } = packages[`node_modules/${name}`];
  assert.match(version, /^\d+\.\d+\.\d+$/);
  return `${name}@${version}`;
}

// These editable samples are separate documents. The file editor never loads a CDN.
export async function publishPlayground(base, directory = "dist") {
  const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
  async function publish(name, config) {
    const link = `https://livecodes.io/?config=${encodeURIComponent(base + name)}`;
    for (const file of ["../../README.md", "llms.txt"]) {
      assert((await read(file)).includes(`](${link})`), `Missing ${name} link in ${file}`);
    }
    await writeFile(join(directory, name), `${JSON.stringify(config, null, 2)}\n`, { flag: "wx" });
  }

  const { packages } = JSON.parse(await read("../../file-editor/package-lock.json"));
  const cdn = (name) => `https://esm.sh/${pinned(packages, name)}`;
  const theme = cdn("@gotipe/theme");
  const script = await read("release-plan.jsx");
  const config = {
    title: "GoTipe · Edit Markdown in React",
    activeEditor: "script",
    markup: { language: "html", content: '<main id="root"></main>' },
    script: { language: "jsx", content: script },
    style: {
      language: "css",
      content: [
        `@import "${theme}/base.css";`,
        `@import "${theme}/theme.css";`,
        "body { background: var(--gt-page-bg); color: var(--gt-text); }",
      ].join("\n"),
    },
    imports: {
      react: cdn("react"),
      "react/jsx-runtime": `${cdn("react")}/jsx-runtime`,
      "react-dom": `${cdn("react-dom")}?external=react`,
      "react-dom/client": `${cdn("react-dom")}/client?external=react`,
      "@gotipe/block-editor": `${cdn("@gotipe/block-editor")}?bundle&external=react,react-dom`,
    },
    tools: { status: "open", active: "console" },
  };
  await publish("livecodes.json", config);

  const { packages: app } = JSON.parse(await read("../../package-lock.json"));
  const markdown = pinned(app, "@gotipe/markdown");
  for (const [file, title] of [
    ["selection", "Which Plan did you select?"],
    ["table", "Which column owns the pipe?"],
    ["snapshot", "Did an untouched file change?"],
    ["breaks", "Why did Web change after a Mobile edit?"],
  ]) {
    await publish(`${file}.json`, {
      title: `GoTipe · ${title}`,
      activeEditor: "script",
      script: { language: "javascript", content: await read(`${file}.js`) },
      imports: { "@gotipe/markdown": `https://esm.sh/${markdown}` },
      tools: { status: "full", active: "console" },
    });
  }

  const { packages: agent } = JSON.parse(await read("../../agent-edit/package-lock.json"));
  const suggestions = pinned(agent, "@gotipe/suggestions");
  const core = pinned(agent, "@gotipe/core");
  await publish("agent-edit.json", {
    title: "GoTipe · Which review did the agent change?",
    activeEditor: "script",
    script: { language: "javascript", content: await read("agent-edit.js") },
    imports: { "@gotipe/suggestions": `https://esm.sh/${suggestions}?bundle&deps=${core}` },
    tools: { status: "full", active: "console" },
  });
}
