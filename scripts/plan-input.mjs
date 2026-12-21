import { isUtf8 } from "node:buffer";
import { readFileSync, statSync } from "node:fs";
import { parseMarkdown } from "@gotipe/markdown";

export const usage = "Usage: node scripts/check-plan.mjs [file.md [line-number | --roundtrip | --toggle line | --expect edited.md [--latest current.md]] [--summary]]";
export const comparisonExample = "node scripts/check-plan.mjs samples/PLAN.md --expect samples/EDITED.md";
export const checklistExample = "node scripts/check-plan.mjs samples/CHECKLIST.md --toggle 4";

function readPlan(file) {
  const stat = statSync(file);
  if (!stat.isFile() || stat.size > 1024 * 1024) {
    console.error("Choose a regular Markdown file up to 1 MiB.");
    return;
  }
  const bytes = readFileSync(file);
  if (!isUtf8(bytes) || bytes.includes(0)) {
    console.error("Choose UTF-8 Markdown without NUL bytes.");
    return;
  }
  return bytes.toString();
}

// Keep the raw fences and the exact boundary chosen by the installed GoTipe codec.
function parts(text) {
  const { bom, frontMatter } = parseMarkdown(text).snapshot;
  return { bom, frontMatter, body: text.slice(bom.length + frontMatter.length) };
}

function skip(reason) {
  console.error("SKIP edit.", reason);
}

function checkInputsForLatest(source, draft, latest) {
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
  return { source: latest, draft: current.bom + current.frontMatter + edit.body };
}

export function readInputs(args) {
  const [file, option, value, flag, latestPath] = args;
  const isPath = (s) => Boolean(s) && !["-h", "--help", "--summary", "--expect", "--toggle", "--roundtrip", "--latest"].includes(s);
  const roundtrip = option === "--roundtrip" && args.length === 2;
  const validLine = (s) => /^[1-9]\d*$/.test(s) && Number.isSafeInteger(Number(s));
  const byLine = args.length === 2 && validLine(option);
  const latest = args.length === 5 && flag === "--latest" && isPath(latestPath);
  const replay = option === "--expect" && isPath(value) && (args.length === 3 || latest);
  const toggle = option === "--toggle" && validLine(value) && args.length === 3;
  if (!isPath(file) || (args.length > 1 && !byLine && !replay && !roundtrip && !toggle)) {
    console.error(usage);
    return;
  }
  const source = readPlan(file);
  if (source === undefined) return;
  if (toggle) return { source, toggle: Number(value) };
  if (replay) {
    const draft = readPlan(value);
    if (draft === undefined) return;
    if (!latest) return { source, draft };
    const current = readPlan(latestPath);
    if (current === undefined) return;
    return checkInputsForLatest(source, draft, current);
  }
  return { source, requested: byLine ? Number(option) : undefined, roundtrip };
}
