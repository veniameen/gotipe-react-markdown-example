import { resolve } from "node:path";
import { checklistExample, comparisonExample, firstDifferentByte, isTaskAction, lineBreaks, parts, usage } from "./plan-input.mjs";

const feedbackThread = "https://github.com/veniameen/gotipe/issues/2";
const wordThread = "https://bsky.app/profile/veniameen.bsky.social/post/3n5p3hp744s2t";
export const helpLinks = [feedbackThread, "https://bsky.app/profile/veniameen.bsky.social/post/3n4qpw3dhqk2i"];

// Only suggest bundled paths. The original task line and the reader's file names stay local.
export function showComparisonPractice(args) {
  const latest = args[3] === "--latest";
  const action = args[latest ? 5 : 3];
  const base = "node scripts/check-plan.mjs samples/";
  let example = comparisonExample;
  if (action === "--uncheck" && latest) {
    console.error("For --uncheck with --latest, keep the same checked task in both the original and the newer copy.");
    return;
  }
  if (action === "--check") {
    const header = latest ? " --latest samples/UPDATED.md" : "";
    example = base + "RELEASE.md --expect samples/CHECKED.md" + header + " --check 9";
  } else if (action === "--uncheck") {
    example = base + "CHECKED.md --expect samples/RELEASE.md --uncheck 9";
  } else if (action === "--word-plan") {
    example = base + "FRIDAY.md --expect samples/MONDAY.md --word-plan samples/CHANGE.txt";
  } else if (latest) {
    example += " --latest samples/LATEST.md";
    if (action === "--one-word") example += " --one-word";
  } else if (action === "--one-word") {
    example = base + "FRIDAY.md --expect samples/MONDAY.md --one-word";
  }
  console.error("Try the edit on the included files:\n" + example);
  if (args.at(-2) === "--saved") console.error("To check --saved too, supply your own separate output file.");
}

// Called only after a successful replay and a failed whole-file comparison.
// Use GoTipe's raw boundaries, so an extra line after the fence is a body change.
// Only explain a byte mismatch. A CRLF/LF conversion still needs review.
function onlyLineEndingsDiffer(left, right) {
  if (left === right || /\r(?!\n)/.test(left) || /\r(?!\n)/.test(right)) return false;
  return left.replaceAll("\r\n", "\n") === right.replaceAll("\r\n", "\n");
}

// GoTipe preserves raw fences, including Markdown between two dividers.
// Limit this hint to plain metadata fields. Leave complex or incomplete input
// to the ordinary diff hints. Never change which edits are eligible for replay.
function simpleHeader(frontMatter) {
  const lines = frontMatter.trimEnd().split(/\r\n|\n|\r/).slice(1, -1);
  const keys = new Set();
  for (const line of lines) {
    if (/^[ \t]*(?:#|$)/.test(line)) continue;
    const field = /^([\p{L}\d_][\p{L}\p{M}\d_.-]*):[ \t]+(\S.*)$/u.exec(line.trimEnd());
    if (!field || keys.has(field[1])) return false;
    const value = field[2];
    if (!/^(?:"[^"\\]*"|'[^']*')$/.test(value) &&
        (!/^[\p{L}\d_][\p{L}\p{M}\d_.:+/ -]*$/u.test(value) || /:(?: |$)/.test(value))) return false;
    keys.add(field[1]);
  }
  return keys.size > 0;
}

// A skipped replay has no approved version. Describe the saved bytes against
// each input independently, even if a build kept the draft body but reverted its header.
function savedPart(label, original, draft, actual) {
  if (actual === original && actual === draft) return `The saved ${label} matches both the original and the draft.`;
  if (actual === original) return `The saved ${label} matches the original.`;
  if (actual === draft) return `The saved ${label} matches the draft.`;
  if (onlyLineEndingsDiffer(actual, original)) return `Only line endings differ between the saved ${label} and the original.`;
  if (onlyLineEndingsDiffer(actual, draft)) return `Only line endings differ between the saved ${label} and the draft.`;
  return `The saved ${label} differs from both the original and the draft.`;
}

export function draftHeaderHint(snapshot, draft, persisted) {
  const { text, bom, frontMatter } = snapshot;
  if (!frontMatter || draft.startsWith(bom + frontMatter) || !simpleHeader(frontMatter)) return;
  const edited = parts(draft);
  if (!simpleHeader(edited.frontMatter)) return;
  const body = text.slice(bom.length + frontMatter.length);
  const hints = ["The YAML header already differs in the draft.",
    body === edited.body ? "The body is unchanged." : "The body also changed."];
  if (persisted === undefined) {
    if (body !== edited.body) hints.push("Try the body edit alone on a fresh copy. Use --saved to check the rebuilt file.");
  } else {
    const saved = parts(persisted);
    if (bom !== saved.bom) hints.push("The byte order mark differs in the saved file.");
    if (simpleHeader(saved.frontMatter)) {
      hints.push(savedPart("YAML header", frontMatter, edited.frontMatter, saved.frontMatter));
      hints.push(savedPart("body", body, edited.body, saved.body));
    }
  }
  return hints.join(" ");
}

function bodyDifference(source, approved, actual) {
  if (actual === approved) return "The body matches the approved edit. Review the file header before using this copy.";
  const original = parts(source).body;
  if (actual === original) return "The body matches the original. Check which source supplied the unedited body.";
  if (onlyLineEndingsDiffer(actual, approved)) return "Only line endings differ from the approved body.";
  if (onlyLineEndingsDiffer(actual, original)) return "Only line endings differ from the original body.";
  return "The body differs from both the original and the approved edit. Review the full diff.";
}

export function showSavedDifference(source, expected, saved, summary) {
  const approved = parts(expected);
  const actual = parts(saved);
  const hints = [];
  if (actual.bom !== approved.bom) hints.push("The byte order mark differs.");
  if (actual.frontMatter !== approved.frontMatter) {
    hints.push(onlyLineEndingsDiffer(actual.frontMatter, approved.frontMatter)
      ? "Only line endings differ in the YAML header."
      : "The YAML header differs.");
  }
  hints.push(bodyDifference(source, approved.body, actual.body));
  console.error("REVIEW saved file.", hints.join(" "));
  if (summary) return;

  const bytes = Buffer.from(saved);
  const offset = firstDifferentByte(Buffer.from(expected), bytes);
  const line = 1 + lineBreaks(bytes.toString("utf8", 0, offset));
  const where = offset === bytes.length ? "at the end of the saved file" : "in the saved file";
  console.error(`First difference at byte ${offset + 1} on line ${line} ${where}.`);
}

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
  return /(?:^|[\\/])samples[\\/](CHECKLIST|LAUNCH|MEETING|INDENTED|SUBTASKS|FRIDAY|MONDAY|MONDAY-JO|BEFORE|DRAFT|BUILD|PLAN|EDITED|LATEST|REBUILT|RELEASE|CHECKED|UPDATED|GUIDE)\.md$/i.test(resolve(file));
}

function usesSample([file, option, copy, flag, latest]) {
  return isSample(file) || (option === "--expect" && isSample(copy)) ||
    (flag === "--latest" && isSample(latest));
}

export function showSkippedEditHelp(args) {
  const [file, option] = args;
  if (usesSample(args)) return;
  if (option === "--expect") {
    if (args.length !== 3 || file === "--stdin") return;
    console.error("Still stuck? Describe the edit and what changed on save with a made-up example.");
  } else {
    console.error("Check the task label locally before choosing another line.");
    console.error("Still stuck? Describe the checklist with a made-up example.");
  }
  console.error("Optional public question in the GitHub thread (sign-in required). Omit file names, paths, private text and credentials.");
  console.error(feedbackThread);
}

export function showNextStep(args, status) {
  const [file, option] = args;
  if (!file || file === "-h" || file === "--help" || option === "--task-lines") return;
  if (status === 0 && isTaskAction(option) && checklists.includes(resolve(file))) {
    console.error("To try your checklist, replace the sample path with a quoted path to a local copy.");
    console.error(`Use --task-lines in place of ${option} and its number. This lists line numbers without task text.`);
    return;
  }
  if (usesSample(args)) return;
  if (status === 0) console.error(args.includes("--saved")
    ? "Compared the saved file on disk. Your files are unchanged."
    : "Checked in memory. Your files are unchanged.");
  let question = "Did the edit work for your task? What needed to stay intact?";
  if (status === 1) {
    question = "Need help with the difference? Describe what changed using a made-up example.";
  } else if (option === "--roundtrip") {
    question = "This checked saving without edits. What edit do you want to try?";
  } else if (option === "--expect" && (isTaskAction(args[3]) || isTaskAction(args[5]))) {
    question = "Was that the intended task? Check the label on the original line.";
  } else if (isTaskAction(option)) {
    question = "Is this still the task you meant? If it moved, edit a fresh copy and use --expect.";
  }
  console.error(question);
  console.error("Optional public reply on GitHub or Bluesky (sign-in required).\nOmit file names, paths, private text and credentials.");
  const destinations = args.includes("--one-word") || args.includes("--word-plan") ? [feedbackThread, wordThread] : helpLinks;
  console.error(destinations.join("\n"));
}

export function showHelp() {
  console.log([
    "Check a Markdown edit locally with GoTipe (Node.js 22, 24 or 26).",
    usage,
    "",
    "Check one task in the four-line sample. Your file stays unchanged.",
    checklistExample,
    "",
    "Try the homepage task (Cut the release note) or the introduction (Write the migration guide).",
    "node scripts/check-plan.mjs samples/LAUNCH.md --toggle 10",
    "node scripts/check-plan.mjs samples/MEETING.md --toggle 6",
    "node scripts/check-plan.mjs samples/SUBTASKS.md --toggle 5",
    "",
    "List possible checkbox lines without showing their text or testing a change.",
    "node scripts/check-plan.mjs samples/CHECKLIST.md --task-lines",
    "Confirm the current task label. Use --check to tick it, --uncheck to clear it or --toggle to reverse it.",
    "If the task already has the requested state, the edit is skipped (exit 2).",
    "node scripts/check-plan.mjs samples/MEETING.md --check 6 --summary",
    "node scripts/check-plan.mjs samples/MEETING.md --uncheck 5 --summary",
    "",
    "If you miss the row, look for nearby task lines. No eligible checkbox?",
    "Try --roundtrip for a save without edits, or check a wording change as below.",
    "",
    "Compare two included files. Only line 8 should change.",
    comparisonExample,
    "Did an agent change only the YAML? Replay your body edit on the newer copy.",
    comparisonExample + " --latest samples/LATEST.md",
    "Two identical task labels? Select the original line (Mobile, line 9) even if the latest YAML grew.",
    "node scripts/check-plan.mjs samples/RELEASE.md --expect samples/CHECKED.md --latest samples/UPDATED.md --check 9",
    "Review both changes before saving. A passing check cannot lock the file.",
    "",
    "Use your own UTF-8 files up to 1 MiB. Replace the quoted paths below.",
    "Try a one-word insertion in a paragraph. A line number selects it.",
    'node scripts/check-plan.mjs "../PLAN.md"',
    'node scripts/check-plan.mjs "../PLAN.md" 12 --summary',
    "Save twice without editing",
    'node scripts/check-plan.mjs "../PLAN.md" --roundtrip',
    "Use the task line in the current file, counting from 1. Line 4 may now hold another task.",
    'node scripts/check-plan.mjs "../PLAN.md" --toggle 4',
    "For an empty file or YAML header, add the first plain line in a copy. Keep blank lines and end with a newline.",
    "For existing text, change one plain word in a paragraph, even after a link. Keep the link intact.",
    "With --word-plan, the named word can also be bold or italic. Keep its markers unchanged.",
    "Toggle one task or subtask. Keep wording edits to a single-line top-level list item.",
    "Keep everything else, including line endings, then compare both files.",
    'node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md"',
    "For a single word replacement, check your diff, then add --one-word.",
    "node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md --one-word",
    "To check the exact change, write the original line number, old word and new word in a separate file.",
    "node scripts/check-plan.mjs samples/FRIDAY.md --expect samples/MONDAY.md --word-plan samples/CHANGE.txt",
    "Keep spaces and punctuation intact. Confirm which word changed in your copy.",
    "Require the edit to check a particular task. Count from 1 in the original file.",
    'node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md" --check 4',
    "Use --uncheck 4 to clear it. Inspect the label first. Both options also work with --stdin.",
    "Already edited a tracked file? Pipe the committed bytes into --stdin --expect PLAN.md.",
    "See README.md for the Git command. Keep Git errors and shell history private.",
    "After saving or rebuilding, compare the actual output with the edit. Keep a separate copy of each file.",
    'node scripts/check-plan.mjs "../PLAN.md" --expect "../EDITED.md" --saved "../REBUILT.md"',
    "Use --saved after any --latest or edit checks. Only PASS saved file verifies the supplied output.",
    "On REVIEW, check the header and body separately. The position marks the first difference only.",
    "Append --summary to omit file names, text and positions. Say if you used your own file.",
    "For local line suggestions on SKIP, run again without --summary.",
    "",
    "The checker reads locally. It never writes or uploads your files.",
    "Check results   0 passed   1 review the edit or diff   2 incomplete",
    "See README.md for examples and limits.",
    "",
    "Need help? Say what should stay intact and whether you used a sample or your own file.",
    "Reply in the GitHub thread (sign-in required) or on Bluesky.",
    "Replies are public. Omit file names, paths, private text and credentials.",
    ...helpLinks,
  ].join("\n"));
}
