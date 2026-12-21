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
