import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";

// The editable sample is a separate document. The file editor never loads a CDN.
export async function publishPlayground(base) {
  const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
  const { packages } = JSON.parse(await read("../ready-editor/package-lock.json"));
  function cdn(name) {
    const { version } = packages[`node_modules/${name}`];
    assert.match(version, /^\d+\.\d+\.\d+$/);
    return `https://esm.sh/${name}@${version}`;
  }
  const theme = cdn("@gotipe/theme");
  const script = await read("release-plan.jsx");
  const link = `https://livecodes.io/?config=${encodeURIComponent(`${base}livecodes.json`)}`;
  for (const file of ["../../README.md", "llms.txt"]) {
    assert((await read(file)).includes(`](${link})`), `Missing LiveCodes link in ${file}`);
  }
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
  await writeFile("dist/livecodes.json", `${JSON.stringify(config, null, 2)}\n`, { flag: "wx" });
}
