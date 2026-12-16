import assert from "node:assert/strict";
import { posix } from "node:path";
import { parseMarkdown } from "@gotipe/markdown";

// The README opens at the root of the extracted ZIP. Code samples can mention
// fictitious files, so only check links and definitions in the parsed document.
export function checkReadmeLinks(markdown, files) {
  function check(href) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return;
    const [path] = href.split(/[?#]/);
    if (!path) return;
    const file = posix.normalize(decodeURIComponent(path));
    assert(files.has(file), `README.md links to missing archive file: ${file}`);
  }

  function visit(block) {
    if (block.type === "markdownRaw" && block.attrs.kind === "definition") {
      // GoTipe keeps reference definitions as source, including optional titles.
      const target = block.content.match(/\]:\s*(?:<([^>]+)>|(\S+))/);
      assert(target, "Expected a README link destination");
      check(target[1] ?? target[2]);
    }
    if (Array.isArray(block.content)) {
      for (const span of block.content) {
        for (const mark of span.marks) {
          if (mark.type === "link") check(mark.attrs.href);
        }
      }
    }
    block.children.forEach(visit);
  }
  parseMarkdown(markdown).doc.blocks.forEach(visit);
}
