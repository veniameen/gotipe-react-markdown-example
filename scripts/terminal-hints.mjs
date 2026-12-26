import { resolve } from "node:path";
import { isTaskAction } from "./plan-input.mjs";

const helpForm = "https://github.com/veniameen/gotipe/issues/new?template=integration_help.yml&title=Markdown%20plan%20check";
export const helpLinks = [helpForm, "https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i"];

export function showTaskLines(rows, summary) {
  const lines = [];
  for (const row of rows) {
    if (row.kind !== "checkbox") continue;
    if (summary) {
      console.log("Found task lines. Run without --summary to see their numbers locally. No edit was tested.");
      return 0;
    }
    lines.push(row.line);
  }
  if (!lines.length) {
    console.log("No eligible checkbox found. Use --roundtrip to check a save without edits.");
    return 2;
  }
  console.log("Task lines: " + lines.join(", "));
  console.log("Check the label in your file. Use --check, --uncheck or --toggle with that line number.");
  console.log("No edit was tested.");
  return 0;
}

// The first mismatch is a byte offset. Never print the line or infer what
// changed later in the file from this one difference.
export function checkboxHint(expected, saved, offset) {
  const prefix = expected.subarray(0, offset);
  const start = 1 + Math.max(prefix.lastIndexOf(10), prefix.lastIndexOf(13));
  const task = /^\uFEFF?([ \t]*)[-+*][ \t]+\[[ xX]\]/;
  const before = task.exec(expected.toString("utf8", start));
  const after = task.exec(saved.toString("utf8", start));
  if (!before || !after) return;
  if (before[1] !== after[1]) {
    return "The indentation before a task marker changed. Check the nesting before saving in your app.";
  }
  if (offset >= start + Buffer.byteLength(before[0]) &&
      expected[offset] === 0x5b && saved[offset] === 0x5c && saved[offset + 1] === 0x5b) {
    return "The saved copy added a backslash before a square bracket. Check the task text before saving in your app.";
  }
}

const checklists = ["CHECKLIST", "LAUNCH", "MEETING", "SUBTASKS"].map((name) =>
  resolve(import.meta.dirname, "../samples", name + ".md"));

// Also recognize exercises copied into another samples directory.
function isSample(file) {
  return /(?:^|[\\/])samples[\\/](CHECKLIST|LAUNCH|MEETING|INDENTED|SUBTASKS|PLAN|EDITED|LATEST)\.md$/i.test(resolve(file));
}

export function showMissedTaskHelp(file) {
  if (isSample(file)) return;
  console.error("Check the task label locally before choosing another line.");
  console.error("Still stuck? Describe the checklist with a made-up example.");
  console.error("Optional public question. Omit file names, paths, private text and credentials.");
  console.error(helpForm);
}

export function showNextStep(args, status) {
  const [file, option] = args;
  if (!file || file === "-h" || file === "--help" || option === "--task-lines") return;
  if (status === 0 && isTaskAction(option) && checklists.includes(resolve(file))) {
    console.error("To try your checklist, replace the sample path with a quoted path to a local copy.");
    console.error(`Use --task-lines in place of ${option} and its number. This lists line numbers without task text.`);
    return;
  }
  if (isSample(file)) return;
  let question = "Did the edit work for your task? What needed to stay intact?";
  if (status === 1) {
    question = "Need help with the difference? Describe what changed using a made-up example.";
  } else if (option === "--roundtrip") {
    question = "This checked saving without edits. What edit do you want to try?";
  } else if (isTaskAction(option)) {
    question = "Is this still the task you meant? If it moved, edit a fresh copy and use --expect.";
  }
  console.error(question);
  console.error("Optional public reply. Omit file names, paths, private text and credentials.");
  console.error(helpLinks.join("\n"));
}
