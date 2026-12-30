import assert from "node:assert/strict";
import { applyAnchoredEdits } from "@gotipe/suggestions";
import { parseMarkdown, serializeMarkdown } from "@gotipe/markdown";
import { short, reviewed, initial, current, changed, expected } from "./cases.mjs";

const apply = (document, edit) => applyAnchoredEdits(document, [edit]);
const preserve = text => {
  const { doc, snapshot } = parseMarkdown(text);
  return serializeMarkdown(doc, snapshot).text;
};

console.log("GoTipe  /  recorded agent edits  /  in memory only");
console.log("Goal: change Mobile from queued to ready. Keep edits by other people.");
console.log("\nOriginal: Jo owns the release. Only Mobile is queued.");
console.log("First response:", JSON.stringify(short));
assert.deepEqual(apply(initial, short), { ok: true, text: initial.replace("queued", "ready") });
console.log("1  MATCH       One queued task. Mobile changes.");

const duplicate = apply(current, short);
assert.deepEqual(duplicate, { ok: false, reason: "ambiguous", index: 0 });
console.log("2  AMBIGUOUS   Casey adds Web. Two queued tasks. Stop.");

const wrong = apply(changed, short);
assert.deepEqual(wrong, { ok: true, text: changed.replace("Web review\n\nStatus: queued.", "Web review\n\nStatus: ready.") });
console.log("3  WRONG ROW   Mobile is now blocked. The only queued task is Web.");
console.log("               The text matched. The host must reject this candidate.");

console.log("\nSecond response:", JSON.stringify(reviewed));
assert.deepEqual(apply(changed, reviewed), { ok: false, reason: "missing", index: 0 });
console.log("4  MISSING     No queued Mobile task here. Stop.");

const crlf = text => text.replaceAll("\n", "\r\n");
const candidate = apply(crlf(current), reviewed);
assert.equal(candidate.ok, true);
const saved = preserve(candidate.text);
assert.deepEqual(Buffer.from(saved), Buffer.from(crlf(expected)));
console.log("5  MATCH       Back on the two-queue revision. Only Mobile changes.");
console.log("               All %d UTF-8 bytes match the expected CRLF file.", Buffer.byteLength(saved));
console.log("\n" + saved);
console.log("Nothing written. A real save must still check the current revision.");
