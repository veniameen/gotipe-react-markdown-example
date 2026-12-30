const keepSnapshot = true;
// Set this to false and check the heading, line endings and final newline.

import { parseMarkdown, serializeMarkdown } from "@gotipe/markdown";

const source = "Plan\r\n====\r\n\r\n- [ ] Ship";
const { doc, snapshot } = parseMarkdown(source);
const saved = serializeMarkdown(doc, keepSnapshot ? snapshot : undefined).text;

function show(label, text) {
  const size = new TextEncoder().encode(text).length;
  console.log(`${label} · ${size} bytes ${JSON.stringify(text)}`);
}

show("Source", source);
show("Saved", saved);
console.log(saved === source ? "Exact copy" : "Formatting changed");

// GoTipe maintainers prepared this MIT example with AI assistance.
