import { parseMarkdown } from "@gotipe/markdown";
import { findAnchor, applyAnchoredEdits } from "@gotipe/suggestions";

const lineOf = (source, offset) => source.slice(0, offset).split(/\r\n?|\n/).length;

// This example accepts only an isolated, unformatted paragraph. Block offsets
// refer to the unmodified source, including BOM, front matter and CRLF.
const lineBreak = /[\r\n\v\f\u0085\u2028\u2029]/;

function inspect(source, start, end) {
  const { doc, snapshot } = parseMarkdown(source);
  const index = snapshot.blocks.findIndex(b => b.start <= start && end <= b.end);
  if (index < 0) return { reason: "outside a single Markdown block" };
  const block = snapshot.blocks[index];
  if (block.type !== "paragraph") return { reason: "inside " + block.type };
  const raw = source.slice(block.start, block.end);
  const trailing = raw.match(/[ \t]*$/)[0];
  const spans = doc.blocks[index].content;
  if (lineBreak.test(raw) || !Array.isArray(spans) || spans.some(s => s.marks.length) ||
      end > block.end - trailing.length || spans.map(s => s.text).join("") !== raw.slice(0, raw.length - trailing.length)) {
    return { reason: "requires a single plain paragraph" };
  }
  const heading = snapshot.blocks.slice(0, index).findLast(b => b.type === "heading");
  return {
    start: block.start, end: block.end, trailing,
    heading: heading && lineOf(source, heading.start),
    fromHeading: heading && source.slice(heading.start, start).replace(/\r\n?/g, "\n")
  };
}

export function checkTarget(source, edit, intendedLine, returned) {
  if (!Number.isSafeInteger(intendedLine) || intendedLine < 1 ||
      !edit || typeof edit !== "object" || Object.keys(edit).length !== 4 ||
      !["before", "quote", "after", "text"].every(key =>
        Object.hasOwn(edit, key) && typeof edit[key] === "string" &&
        edit[key].isWellFormed() && !edit[key].includes("\0")) ||
      !edit.quote.trim() || !edit.text.trim() || lineBreak.test(edit.quote + edit.text) ||
      edit.quote === edit.text) {
    throw new TypeError("Expected one single-line replacement and a positive line number.");
  }
  const match = findAnchor(source, edit);
  if (!match.ok) return { reason: match.reason };
  const { start, end } = match;
  const line = lineOf(source, start);
  const before = inspect(source, start, end);
  if (before.reason) return { reason: before.reason, line };
  const where = { line, heading: before.heading };
  if (line !== intendedLine) return { ...where, reason: "wrong line" };

  // If the proposal starts with an entire ATX heading, also compare its
  // source line. A text search alone can match "## Mobile" in "### Mobile".
  const context = edit.before.replace(/\r\n?/g, "\n");
  if (context.includes("\n") && /^#{1,6}[ \t]/.test(context) && before.fromHeading !== context) {
    return { ...where, reason: "heading differs" };
  }
  const result = applyAnchoredEdits(source, [edit]);
  if (!result.ok) return { ...where, reason: result.reason };
  const after = inspect(result.text, start, start + edit.text.length);
  if (after.reason || after.start !== before.start ||
      after.end !== before.end + edit.text.length - edit.quote.length ||
      after.trailing !== before.trailing || after.heading !== before.heading) {
    return { ...where, reason: "paragraph structure changed" };
  }
  if (returned !== undefined && returned !== result.text) {
    return { ...where, reason: "returned file differs from the proposed edit" };
  }
  return where;
}
