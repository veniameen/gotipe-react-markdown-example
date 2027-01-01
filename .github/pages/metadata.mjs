// Fixed URLs and preview assets belong to the official Pages build only.
import assert from "node:assert/strict";
import { lstat, mkdir, readFile, writeFile } from "node:fs/promises";
import { publishPlayground } from "./playground.mjs";

export const base = "https://veniameen.github.io/gotipe-react-markdown-example/";
export const editor = `${base}editor/?markdown`;

const pages = {
  notes: {
    url: base,
    title: "Two Markdown notes in React · GoTipe",
    description: "Edit two Markdown notes in React. Check the saved YAML, bold text and CRLF or LF line endings in your browser. GoTipe is free under MIT.",
    alt: "The two-note React demo shows Draft A1 and Draft B2 with both YAML titles and different line endings.",
    help: "llms.txt",
  },
  editor: {
    url: editor,
    title: "Edit a Markdown file in React · GoTipe",
    description: "Open a local Markdown file in the GoTipe React editor. Change a word, save a copy and reopen it. Free under MIT, no install or sign-in.",
    alt: "A release plan in GoTipe with the deadline moved to Monday, a completed task and shortcuts for opening and saving a Markdown file.",
    help: "../llms.txt",
  },
};

async function publish(name) {
  const file = new URL(name, import.meta.url);
  assert((await lstat(file)).isFile());
  const bytes = await readFile(file);
  if (name.endsWith(".png")) {
    assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1200, 630]);
  } else if (name === "llms.txt") {
    const guide = bytes.toString();
    for (const page of Object.values(pages)) assert(guide.includes(`(${page.url})`));
  } else if (name.endsWith(".mp4")) {
    assert.equal(bytes.toString("ascii", 4, 8), "ftyp");
    assert(bytes.indexOf("moov") > 0 && bytes.indexOf("moov") < bytes.indexOf("mdat"));
  } else if (name.endsWith(".vtt")) {
    assert(bytes.toString().startsWith("WEBVTT"));
  } else if (name === "touch/release.md") {
    assert.equal(bytes.length, 91);
    assert.equal(bytes.toString().split("\r\n").filter(line => line === "- [ ] Check the build").length, 2);
  } else {
    assert.equal(name, "release.md");
    assert.equal(bytes.length, 165);
    assert.equal(bytes.toString().split("\r\n")[13], "- [ ] Check the [links](./links.md)");
  }
  await writeFile(`dist/${name}`, bytes, { flag: "wx" });
}

export async function pageMetadata(name, html) {
  const { url, title, description, alt, help } = pages[name];
  assert.equal(html.split(`<title>${title}</title>`).length, 2);
  assert.doesNotMatch(html, /<(?:link|meta)\b[^>]+(?:rel="canonical"|name="description"|property="og:|name="twitter:)/i);
  if (name === "notes") {
    await publishPlayground(base);
    await publish("llms.txt");
    for (const clip of ["one-byte", "keyboard", "rebuild", "route-a", "two-saves", "spec", "anchor", "callback"]) {
      await publish(`${clip}.mp4`);
      await publish(`${clip}.vtt`);
    }
    await mkdir("dist/touch");
    for (const asset of ["two-tasks.mp4", "two-tasks.vtt", "release.md"]) {
      await publish("touch/" + asset);
    }
    await publish("release.md");
    for (const sample of ["RUNBOOK", "HANDOFF", "UNDERLINE"]) {
      const file = new URL(`../../samples/${sample}.md`, import.meta.url);
      assert((await lstat(file)).isFile());
      await writeFile(`dist/${sample.toLowerCase()}.md`, await readFile(file), { flag: "wx" });
    }
    await publish("task-lines.png");
  }
  await publish(`${name}.png`);
  const social = { title, description, image: `${base}${name}.png`, "image:alt": alt };
  const og = {
    type: "website", site_name: "GoTipe", url, ...social,
    "image:type": "image/png", "image:width": "1200", "image:height": "630",
  };
  const twitter = { card: "summary_large_image", ...social };
  const tags = (attr, prefix, values) => Object.entries(values).map(([key, content]) => {
    assert.doesNotMatch(content, /[<"&]/);
    return `<meta ${attr}="${prefix}:${key}" content="${content}" />`;
  });
  return [
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<link rel="help" type="text/plain" href="${help}" />`,
    '<link rel="license" href="licenses.txt" />',
    ...tags("property", "og", og),
    ...tags("name", "twitter", twitter),
  ].join("\n    ");
}
