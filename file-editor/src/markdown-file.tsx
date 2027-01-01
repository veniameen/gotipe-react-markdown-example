import { PageEditor, type PageEditorHandle } from "@gotipe/block-editor";
import { type Block, type ParseResult, type SnapshotBlock, parseMarkdown } from "@gotipe/markdown";
import { useEffect, useRef, useState } from "react";

const sample = `# Release plan

Ship Friday.

- [ ] Review the release notes

Tick the box and choose Save a copy. Use Open .md to reopen the download. Is the task still checked?

Open your own .md file with Ctrl+O (⌘O on Mac). Save a copy with Ctrl+S (⌘S).
`;

// Preserve an optional UTF-8 byte order mark outside the editable document.
async function readFile(file: File) {
  if (!/\.md$/i.test(file.name) || file.size > 1024 * 1024) {
    throw new Error("Choose a .md file up to 1 MiB.");
  }
  return decodeNote(new Uint8Array(await file.arrayBuffer()));
}

export function decodeNote(bytes: Uint8Array) {
  if (bytes.length > 1024 * 1024) throw new Error("Choose a .md file up to 1 MiB.");
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  if (text.includes("\0")) throw new Error("This file contains a NUL character.");
  const bom = text.startsWith("\uFEFF") ? "\uFEFF" : "";
  return { bom, markdown: text.slice(bom.length) };
}

// Source offsets are relative to the top-level block. Only splice literal text,
// never a link target, an escape, an entity or a Markdown delimiter.
function literalStart(block: SnapshotBlock, id: string, from: number, to: number) {
  const part = block.segments.find(
    (part) => part.exact && part.blockId === id && part.textFrom <= from && to <= part.textTo,
  );
  return part && block.start + part.mdFrom + from - part.textFrom;
}

function changedRun(
  before: Block,
  after: Block,
): { id: string; from: number; old: string; text: string } | undefined {
  if (before.id !== after.id || before.type !== after.type) return;
  if (Array.isArray(before.content) && Array.isArray(after.content)) {
    const old = before.content.map((span) => span.text).join("");
    const text = after.content.map((span) => span.text).join("");
    if (old !== text) {
      let from = 0;
      while (from < old.length && old[from] === text[from]) from++;
      let end = old.length;
      let next = text.length;
      while (end > from && next > from && old[end - 1] === text[next - 1]) {
        end--;
        next--;
      }
      return { id: before.id, from, old: old.slice(from, end), text: text.slice(from, next) };
    }
  }
  for (const [i, child] of before.children.entries()) {
    const current = after.children[i];
    if (!current) return;
    const change = changedRun(child, current);
    if (change) return change;
  }
}

// Compare the entire document, including nested IDs, marks, links and attributes.
function sameDocument(left: ParseResult, right: ParseResult) {
  return (
    left.snapshot.frontMatter === right.snapshot.frontMatter &&
    JSON.stringify(left.doc) === JSON.stringify(right.doc)
  );
}

// PageEditor can normalize the changed paragraph. Use the same spelling for
// downloads and unsaved edits. Keep the draft if a smaller diff is uncertain.
function fileCopy(opening: string, draft: string): string {
  if (opening === draft) return draft;
  const before = parseMarkdown(opening);
  const previous = before.snapshot;
  const after = parseMarkdown(draft, { previous });
  if (previous.blocks.length !== after.snapshot.blocks.length) return draft;
  for (const [i, source] of previous.blocks.entries()) {
    const written = after.snapshot.blocks[i];
    if (source.fingerprint === written.fingerprint) continue;
    // Keep every other block, the header, blank lines and trailing whitespace intact.
    if (
      opening.slice(0, source.start) !== draft.slice(0, written.start) ||
      opening.slice(source.end) !== draft.slice(written.end)
    )
      return draft;
    const change = changedRun(before.doc.blocks[i], after.doc.blocks[i]);
    if (!change) return draft;
    const { id, from, old, text } = change;
    if (/[\r\n]/.test(old + text)) return draft;
    const start = literalStart(source, id, from, from + old.length);
    const saved = literalStart(written, id, from, from + text.length);
    if (
      start === undefined ||
      saved === undefined ||
      opening.slice(start, start + old.length) !== old ||
      draft.slice(saved, saved + text.length) !== text
    )
      return draft;
    const candidate = opening.slice(0, start) + text + opening.slice(start + old.length);
    if (candidate === draft) return draft;
    return sameDocument(parseMarkdown(candidate, { previous }), after) ? candidate : draft;
  }
  // Undo can restore the document after a save has normalized its Markdown.
  // A matching fingerprint alone would ignore IDs and the YAML header.
  return sameDocument(before, after) ? opening : draft;
}

function download(text: string) {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "note-copy.md";
  try {
    link.click();
  } finally {
    // Let the browser start reading before releasing this URL.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

// Opening a note should not contact servers named in the document.
const host = { resolveAsset: () => null };

type FileCommands = { open: () => void; save: () => void };
type FileProps = {
  actions: (commands: FileCommands) => React.ReactNode;
  initial?: ReturnType<typeof decodeNote>;
};
export function MarkdownFile({ actions, initial }: FileProps) {
  const commands = useRef<FileCommands | null>(null);
  const [file, setFile] = useState({ id: 0, ...(initial ?? { bom: "", markdown: sample }) });
  const page = useRef<PageEditorHandle>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const picker = input.current;
    if (!picker) return;
    let request = 0;
    const open = () => {
      const current = ++request;
      // Browsers otherwise suppress change on a second selection of the same path.
      picker.value = "";
      picker.onchange = async () => {
        const selected = picker.files?.[0];
        if (!selected || current !== request) return;
        let next: Awaited<ReturnType<typeof readFile>>;
        try {
          next = await readFile(selected);
        } catch (error) {
          if (current !== request) return;
          window.alert(
            error instanceof TypeError
              ? "Choose a UTF-8 Markdown file."
              : error instanceof Error
                ? error.message
                : "Could not read the file.",
          );
          return;
        }
        if (current !== request || !page.current?.editor) return;
        // The user may have kept typing during the read.
        const draft = fileCopy(file.markdown, page.current.flush());
        if (
          draft !== file.markdown &&
          draft !== next.markdown &&
          !window.confirm("Replace your edits? Cancel to save a copy first.")
        )
          return;
        setFile({ id: file.id + 1, ...next });
      };
      picker.click();
    };

    function shortcut(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.defaultPrevented
      )
        return;
      const key = event.key.toLowerCase();
      const opening = key === "o" || event.code === "KeyO";
      if (!opening && key !== "s" && event.code !== "KeyS") return;
      event.preventDefault();
      if (event.repeat || event.isComposing || !page.current?.editor) return;
      if (opening) open();
      else save();
    }
    function save() {
      if (page.current?.editor) download(file.bom + fileCopy(file.markdown, page.current.flush()));
    }
    function warn(event: BeforeUnloadEvent) {
      // A download can be cancelled. Only reopening a copy confirms its contents.
      if (
        page.current?.editor &&
        fileCopy(file.markdown, page.current.getMarkdown()) !== file.markdown
      )
        event.preventDefault();
    }
    commands.current = { open, save };
    window.addEventListener("keydown", shortcut);
    window.addEventListener("beforeunload", warn);
    return () => {
      commands.current = null;
      request++;
      picker.onchange = null;
      picker.value = "";
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("beforeunload", warn);
    };
  }, [file]);

  // A fresh history even if two files have the same name.
  return (
    <>
      {actions({ open: () => commands.current?.open(), save: () => commands.current?.save() })}
      <input hidden ref={input} type="file" accept=".md" />
      <PageEditor key={file.id} ref={page} markdown={file.markdown} host={host} locale="en" />
    </>
  );
}
