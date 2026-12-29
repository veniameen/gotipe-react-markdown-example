// Soft breaks and markup separate source positions from editor offsets.
// Inspect ordered segments and runs together so long, fully marked paragraphs
// do not need a new scan of the preceding runs for every segment.
function* plainSpans(snapshot, range, block, parts) {
  const runs = block?.content ?? [];
  let i = 0;
  let base = 0;
  for (const part of parts) {
    if (!part?.exact || !block || part.blockId !== block.id) continue;
    while (i < runs.length && base + runs[i].text.length <= part.textFrom) {
      base += runs[i++].text.length;
    }
    const run = runs[i];
    if (!run || run.marks?.length || part.textFrom < base) continue;
    const start = range.start + part.mdFrom;
    const text = snapshot.text.slice(start, range.start + part.mdTo);
    const offset = part.textFrom - base;
    if (!text.trim() || /[\r\n]/.test(text) || part.textTo - part.textFrom !== text.length) continue;
    if (run.text.slice(offset, offset + text.length) !== text) continue;
    yield { blockId: block.id, start, text, offset: part.textFrom };
  }
}

// A replay still checks the exact segment selected by the edit in both copies.
export function plainTarget(snapshot, range, block, part, line) {
  const target = plainSpans(snapshot, range, block, [part]).next().value;
  if (target) return { ...target, line };
}

function words(text) {
  return text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu);
}

// Resolve the instruction against the original before replaying a newer header.
// A repeated word on this line would leave two valid answers, so decline both.
export function resolveWordPlan(original, draft, instruction) {
  const match = /^\uFEFF?([1-9]\d*)[ \t]+(\S+)[ \t]+(\S+)(?:\r\n?|\n)?$/u.exec(instruction);
  if (!match) return false;
  const [, row, from, to] = match;
  const line = Number(row);
  if (!Number.isSafeInteger(line) || from === to) return false;
  if (![from, to].every((word) => words(word).next().value?.[0] === word)) return false;

  let start = 0;
  let current = 1;
  for (const br of original.matchAll(/\r\n?|\n/g)) {
    if (current === line) break;
    start = br.index + br[0].length;
    current++;
  }
  if (current !== line) return false;
  const tail = original.slice(start);
  const end = tail.search(/[\r\n]/);
  let offset;
  for (const word of words(end < 0 ? tail : tail.slice(0, end))) {
    if (word[0] !== from) continue;
    if (offset !== undefined) return false;
    offset = start + word.index;
  }
  if (offset === undefined) return false;
  if (draft !== original.slice(0, offset) + to + original.slice(offset + from.length)) return false;
  return { offset, before: from, after: to };
}

// The first differing UTF-16 position can fall just after a word that grew
// or shrank. Compare both whole tokens, including any shared prefix or suffix.
function wordAt(text, position) {
  for (const match of words(text)) {
    if (match.index > position) break;
    const end = match.index + match[0].length;
    if (end >= position) return { start: match.index, end };
  }
}

export function changedOneWord(before, after, firstDifference) {
  const a = wordAt(before, firstDifference);
  const b = wordAt(after, firstDifference);
  // Everything before firstDifference already matched in the two source files.
  return Boolean(a && b && a.start === b.start && before.slice(a.end) === after.slice(b.end));
}

// A new paragraph has no source span. Read a single plain run from the copy,
// then target the empty block owned by the editor, never a block from the copy.
export function firstParagraph(original, { doc, snapshot }, empty) {
  if (empty?.type !== "paragraph" || empty.content?.length || original.blocks.length) return;
  const [block] = doc.blocks;
  const [range] = snapshot.blocks;
  if (doc.blocks.length !== 1 || block.type !== "paragraph" || range?.segments.length !== 1) return;
  const span = plainSpans(snapshot, range, block, range.segments).next().value;
  if (!span || span.offset !== 0 || span.text !== span.text.trim()) return;

  // If the last YAML fence ended at EOF, a line break is needed before typing.
  const source = original.text;
  const needsBreak = original.frontMatter && source === original.bom + original.frontMatter && !/[\r\n]$/.test(source);
  const prefix = needsBreak ? source + original.eol : source;
  if (span.start !== prefix.length || !snapshot.text.startsWith(prefix)) return;
  const tail = snapshot.text.slice(span.start + span.text.length);
  if (!/^(?:\r\n?|\n)?$/.test(tail)) return;
  return { target: { kind: "first", blockId: empty.id, start: span.start }, text: span.text };
}

// A hint can point out another way to check a word. It never picks an edit.
// With an explicit line, look only on that line, even in a wrapped paragraph.
export function hasParagraphWord({ doc, snapshot }, start) {
  if (start === -1) return false;
  const end = start === undefined ? -1 : snapshot.text.slice(start).search(/[\r\n]/);
  const blocks = new Map(doc.blocks.map((block) => [block.id, block]));
  for (const range of snapshot.blocks) {
    if (range.type !== "paragraph") continue;
    for (const span of plainSpans(snapshot, range, blocks.get(range.id), range.segments)) {
      const word = span.text.search(/[\p{L}\p{N}]/u);
      if (word < 0) continue;
      const at = span.start + word;
      if (start === undefined || (at >= start && (end < 0 || at < start + end))) return true;
    }
  }
  return false;
}

// Select a single span. Use UTF-16 offsets, widening the selection if a shared
// prefix or suffix ends in the middle of an emoji or combining sequence.
export function replacement(before, after) {
  let from = 0;
  while (from < before.length && before[from] === after[from]) from++;
  let to = before.length;
  let end = after.length;
  while (to > from && end > from && before[to - 1] === after[end - 1]) {
    to--;
    end--;
  }

  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const a = segmenter.segment(before);
  const b = segmenter.segment(after);
  function start(parts, offset) {
    return parts.containing(offset)?.index ?? offset;
  }
  function extra(parts, offset) {
    const group = parts.containing(offset);
    if (!group || group.index === offset) return 0;
    return group.index + group.segment.length - offset;
  }
  from = Math.min(start(a, from), start(b, from));
  // One side may group the common suffix differently, e.g. a flag emoji.
  for (;;) {
    const more = Math.max(extra(a, to), extra(b, end));
    if (!more) break;
    to += more;
    end += more;
  }
  return { from, to, text: after.slice(from, end) };
}
