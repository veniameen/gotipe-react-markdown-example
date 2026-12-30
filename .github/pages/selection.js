const second = true;
// Set this to false to select the bold word instead of the link label.

import { parseMarkdown, serializeMarkdown, textRangeToMd } from "@gotipe/markdown";

const source = "Open **Plan** or [Plan](Plan.md).";
const { doc, snapshot } = parseMarkdown(source);
const { text, map } = serializeMarkdown(doc, snapshot);

// Search the visible paragraph so the filename cannot match.
const block = doc.blocks[0];
const visible = block.content.map(span => span.text).join("");
const word = "Plan";
const from = second ? visible.lastIndexOf(word) : visible.indexOf(word);
const pos = offset => ({ blockId: block.id, offset });
const { start, end } = textRangeToMd(map, pos(from), pos(from + word.length));

console.log(visible);
console.log(`Editor ${from} → Markdown ${start}`);
console.log(`${text}\n${" ".repeat(start)}${"^".repeat(end - start)}`);
console.log(`Selected ${JSON.stringify(text.slice(start, end))}`);

// GoTipe maintainers prepared this MIT example with AI assistance.
