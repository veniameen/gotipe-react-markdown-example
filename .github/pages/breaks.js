const keepSnapshot = true;
// Set this to false and check the end of each Requires line.

import { parseMarkdown, serializeMarkdown } from "@gotipe/markdown";

// Another writer changed only Mobile from 3.4.5 to 3.4.7 before we opened the file.
const latest = "## Web\n\nRequires 3.4.5  \nor later.\n\n## Mobile\n\nRequires 3.4.7  \nor later.\n";
const { doc, snapshot } = parseMarkdown(latest);
const saved = serializeMarkdown(doc, keepSnapshot ? snapshot : undefined).text;
const expected = keepSnapshot ? latest : latest.replaceAll("  \n", "\\\n");
if (saved !== expected) throw new Error("Unexpected Markdown after save");

// Each dot stands for one trailing space. Only the console output uses dots.
function show(label, text) {
  console.log(label);
  console.log(text.replaceAll("  \n", "··\n").slice(0, -1));
}

show("Before save", latest);
show("After save", saved);
console.log(saved === latest ? "Exact copy" : "Both hard breaks changed");

// GoTipe maintainers prepared this MIT example with AI assistance.
