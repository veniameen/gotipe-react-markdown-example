import { isUtf8 } from "node:buffer";
import { readFileSync, statSync } from "node:fs";
import { resolveWordPlan } from "./plain-text.mjs";
import { parseMarkdown } from "@gotipe/markdown";

export const usage = "Usage: node scripts/check-plan.mjs [file.md [line-number | --task-lines | --roundtrip | --toggle line | --check line | --uncheck line | --expect edited.md [--latest current.md] [--one-word | --word-plan change.txt | --check line | --uncheck line] [--saved result.md]] [--summary]]\n       node scripts/check-plan.mjs --stdin --expect edited.md [--one-word | --word-plan change.txt | --check line | --uncheck line] [--saved result.md] [--summary]";
export const comparisonExample = "node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md";
export const checklistExample = "node scripts/check-plan.mjs samples/CHECKLIST.md --toggle 4";

const maxBytes = 1024 * 1024;

function decodePlan(bytes, kind = "Markdown") {
  if (bytes.length > maxBytes) {
    console.error(`Choose ${kind} up to 1 MiB.`);
    return;
  }
  if (!isUtf8(bytes) || bytes.includes(0)) {
    console.error(`Choose UTF-8 ${kind} without NUL bytes.`);
    return;
  }
  return bytes.toString();
}

function readPlan(file, separateFrom = [], kind = "Markdown") {
  const stat = statSync(file, { bigint: true });
  if (!stat.isFile() || stat.size > maxBytes) {
    console.error(`Choose a regular ${kind} file up to 1 MiB.`);
    return;
  }
  for (const input of separateFrom) {
    const other = statSync(input, { bigint: true });
    if (stat.dev === other.dev && stat.ino === other.ino) {
      console.error("Choose a separate saved file. Keep the original, draft and any newer revision as independent inputs.");
      return;
    }
  }
  return decodePlan(readFileSync(file), kind);
}

async function readOriginal() {
  if (process.stdin.isTTY) {
    console.error("Pipe the original Markdown into --stdin or use a file path instead.");
    return;
  }
  // Limit bytes before buffering. A chunk can end in the middle of a UTF-8 character.
  const bytes = Buffer.alloc(maxBytes);
  let length = 0;
  for await (const chunk of process.stdin) {
    if (length + chunk.length > maxBytes) {
      console.error("Choose Markdown up to 1 MiB.");
      return;
    }
    length += chunk.copy(bytes, length);
  }
  if (!length) {
    console.error("Empty input. Check that the original file exists in the selected revision.");
    return;
  }
  return decodePlan(bytes.subarray(0, length));
}

// Keep the raw fences and the exact boundary chosen by the installed GoTipe codec.
export function parts(text) {
  const { bom, frontMatter } = parseMarkdown(text).snapshot;
  return { bom, frontMatter, body: text.slice(bom.length + frontMatter.length) };
}

// Both inputs are UTF-8 byte buffers. A shorter common prefix ends at EOF.
export function firstDifferentByte(expected, actual) {
  let offset = 0;
  while (offset < expected.length && expected[offset] === actual[offset]) offset++;
  return offset;
}

function skip(reason) {
  console.error("SKIP edit.", reason);
}

export function lineBreaks(text) {
  return text.match(/\r\n?|\n/g)?.length ?? 0;
}

function checkInputsForLatest(source, draft, latest, intent) {
  const base = parts(source);
  const edit = parts(draft);
  const current = parts(latest);
  if (!base.frontMatter || !current.frontMatter || !edit.frontMatter) {
    return skip("Use three copies with a complete YAML front matter block in each.");
  }
  if (edit.bom !== base.bom || current.bom !== base.bom) {
    return skip("Keep the same UTF-8 byte order mark in all three copies.");
  }
  if (edit.frontMatter !== base.frontMatter) {
    return skip("The edited copy changed the YAML. Start with a body edit only.");
  }
  if (current.body !== base.body) {
    return skip("The latest body differs from the original. Compare both edits before continuing.");
  }
  if (current.frontMatter === base.frontMatter) {
    return skip("The latest copy is unchanged. Use --expect without --latest.");
  }
  if (edit.body === base.body) {
    return skip("The draft has no body edit. Change one word or tick one task.");
  }

  // The expected bytes come from the input copies, independently of the editor's output.
  console.log("Using the latest YAML in memory. Review the meaning and recheck the revision before saving.");
  const replay = { source: latest, draft: current.bom + current.frontMatter + edit.body };
  if (intent) {
    // The byte-identical body lets us map the replay back to the original row.
    // Labels can repeat, and a new header can put a different task on that row.
    const headerShift = lineBreaks(current.frontMatter) - lineBreaks(base.frontMatter);
    replay.intent = { ...intent, headerShift };
    if (intent.word) {
      const offset = intent.word.offset + current.frontMatter.length - base.frontMatter.length;
      replay.intent.word = { ...intent.word, offset };
    }
  }
  return replay;
}

export function isTaskAction(option) {
  return option === "--toggle" || option === "--check" || option === "--uncheck";
}

// An edited copy alone can describe a different valid edit on the same line.
export function intentMismatch(edit, intent, summary) {
  if (intent.oneWord) {
    if (!edit.oneWord) return "Change one existing word. Check the diff for other changes, including spaces and punctuation.";
    return;
  }
  if (edit.target.kind !== "checkbox") return "The copy changes wording. Change just the checkbox.";
  const originalLine = edit.target.line - (intent.headerShift ?? 0);
  if (originalLine !== intent.line) return summary
    ? "The copy changes a different line. Review the original task."
    : `The copy changes line ${originalLine}. Check the task on line ${intent.line} in the original.`;
  if (intent.oneFile && edit.target.checked === intent.checked) {
    return intent.checked ? "The task is already checked." : "The task is already unchecked.";
  }
  if (edit.checked !== intent.checked) return edit.checked
    ? "The copy leaves the box checked. Expected it to be unchecked."
    : "The copy leaves the box unchecked. Expected it to be checked.";
}

export async function readInputs(args) {
  const isPath = (s) => Boolean(s) && ![
    "-h", "--help", "--summary", "--saved", "--task-lines", "--expect", "--toggle", "--roundtrip", "--latest", "--stdin", "--one-word", "--word-plan", "--check", "--uncheck",
  ].includes(s);
  const savedIndex = args.indexOf("--saved");
  const saved = savedIndex >= 0;
  if (saved && (args[1] !== "--expect" || savedIndex !== args.length - 2 || !isPath(args.at(-1)))) {
    console.error(usage);
    return;
  }
  const output = saved ? args.at(-1) : undefined;
  if (saved) args = args.slice(0, savedIndex);
  const [file, option, value, flag, extra] = args;
  const taskLines = option === "--task-lines" && args.length === 2;
  const roundtrip = option === "--roundtrip" && args.length === 2;
  const validLine = (s) => /^[1-9]\d*$/.test(s) && Number.isSafeInteger(Number(s));
  const byLine = args.length === 2 && validLine(option);
  const latest = flag === "--latest" && isPath(extra);
  const offset = latest ? 5 : 3;
  const [action, row] = args.slice(offset);
  const task = args.length === offset + 2 && (action === "--check" || action === "--uncheck") && validLine(row);
  const planned = args.length === offset + 2 && action === "--word-plan" && isPath(row);
  const oneWord = planned || (args.length === offset + 1 && action === "--one-word");
  const replay = option === "--expect" && isPath(value) && (args.length === offset || task || oneWord);
  const oneTask = isTaskAction(option) && validLine(value) && args.length === 3;
  const piped = file === "--stdin" && replay && !latest;
  const fromFile = isPath(file) && (args.length === 1 || byLine || taskLines || replay || roundtrip || oneTask);
  if (!piped && !fromFile) {
    console.error(usage);
    return;
  }
  const source = piped ? await readOriginal() : readPlan(file);
  if (source === undefined) return;
  if (taskLines) return { source, taskLines };
  if (oneTask) {
    const line = Number(value);
    const intent = option === "--toggle" ? undefined : { oneFile: true, line, checked: option === "--check" };
    return { source, toggle: line, intent };
  }
  if (replay) {
    const draft = readPlan(value);
    if (draft === undefined) return;
    let word;
    if (planned) {
      const instruction = readPlan(row, [], "word plan");
      if (instruction === undefined) return;
      word = resolveWordPlan(source, draft, instruction);
      if (!word) {
        return skip("Check the word plan against the original and the draft. Specify the original line, a unique word on it and its replacement.");
      }
    }
    const intent = oneWord ? { oneWord, word } : task ? { line: Number(row), checked: action === "--check" } : undefined;
    let inputs = { source, draft, intent };
    if (latest) {
      const current = readPlan(extra);
      if (current === undefined) return;
      inputs = checkInputsForLatest(source, draft, current, intent);
      if (!inputs) return;
    }
    if (!saved) return inputs;
    const copies = [value];
    if (planned) copies.push(row);
    if (!piped) copies.push(file);
    if (latest) copies.push(extra);
    const persisted = readPlan(output, copies);
    if (persisted === undefined) return;
    return { ...inputs, persisted };
  }
  return { source, requested: byLine ? Number(option) : undefined, roundtrip };
}
