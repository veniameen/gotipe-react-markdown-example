// Goal: mark only Mobile ready. Read Console first.
// Use sample text only. No model or file access.
import { applyAnchoredEdits } from "@gotipe/suggestions";

const mobile = "blocked"; // Change this to "queued" and check Console again.
const plan = `# Release 42

Owner: Casey

## Web review

Status: queued.

## Mobile review

Status: ${mobile}.
`;

// Both replies ask for the same replacement.
const short = { before: "", quote: "queued", after: "", text: "ready" };
const reviewed = { ...short, before: "## Mobile review\n\nStatus: ", after: ".\n" };

function tryEdit(label, edit) {
  // Start each attempt from the same plan.
  const result = applyAnchoredEdits(plan, [edit]);
  if (!result.ok) {
    console.log(`${label}: ${result.reason} — no edit`);
    return;
  }

  // A unique text match can still be in the wrong section.
  const expected = plan.replace(
    "## Mobile review\n\nStatus: queued.",
    "## Mobile review\n\nStatus: ready."
  );
  if (result.text === expected && expected !== plan) {
    console.log(`${label}: MATCH — Mobile is ready. Web stays queued.`);
  } else if (result.text.includes("## Web review\n\nStatus: ready.")) {
    console.log(`${label}: WRONG ROW — Web is ready. Reject this edit.`);
  } else {
    console.log(`${label}: Unexpected change. Review the result.`, result.text);
  }
}

tryEdit("Word alone", short);
tryEdit("With heading", reviewed);

// GoTipe maintainers prepared this MIT example with AI assistance.
