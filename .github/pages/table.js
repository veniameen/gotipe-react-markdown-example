const moveEscape = true;
// Set this to false to check just the task. Use public samples in LiveCodes.

import { parseMarkdown } from "@gotipe/markdown";

const original = String.raw`# Release handoff

- [ ] Verify owner

| Service | Owner |
| :------ | :---- |
| Docs \| Beta | Jo |
| Search | Ira |
`;

const checked = original.replace("[ ]", "[x]");
const candidate = moveEscape
  ? checked.replace(String.raw`Docs \| Beta | Jo`, String.raw`Docs | Beta \| Jo`)
  : checked;

function inspect(label, text) {
  const { doc } = parseMarkdown(text);
  const table = doc.blocks.find(block => block.type === "table");
  const row = table?.children[1];
  if (row?.children.length !== 2) throw new Error("Expected two columns in the sample.");
  const cells = row.children.map(cell => cell.content.map(span => span.text).join(""));
  const size = new TextEncoder().encode(text).length;
  console.log(label, size, "bytes", JSON.stringify(cells));
}

inspect("Original", original);
inspect("Candidate", candidate);
console.log(candidate === checked ? "Only the task changed" : "Check the table too");
