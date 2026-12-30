// Sample text only. Tick the task and check Console.
// Change Friday below to Monday to run it again.

import { createRoot } from "react-dom/client";
import { PageEditor } from "@gotipe/block-editor";

const plan = `# Release plan

Ship Friday.

- [ ] Review the release notes`;

const root = document.getElementById("root");
if (!root) throw new Error("Missing editor container");
createRoot(root).render(
  <PageEditor
    markdown={plan}
    onChange={(markdown) => console.log(markdown)}
    host={{ resolveAsset: () => null }}
  />
);
