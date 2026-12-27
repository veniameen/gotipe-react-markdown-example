import { useLayoutEffect, useRef, useState } from "react";
import { defineExtension } from "@gotipe/core";
import { FullPreset } from "@gotipe/core/presets";
import { markdownRawNodeSpec, parseMarkdown, serializeMarkdown } from "@gotipe/markdown";
import { Editor, useEditorStatus } from "@gotipe/react";

const rawBlock = defineExtension({ name: "markdownRaw", nodes: [markdownRawNodeSpec] });
const rawMark = defineExtension({
  name: "mdRaw",
  marks: [{ name: "mdRaw", attrs: {}, rank: 90 }],
});

type FileProps = {
  fileId: string;
  source: string;
  onSave: (fileId: string, text: string) => void;
};

export function MarkdownFile(props: FileProps) {
  return <OpenFile key={props.fileId} {...props} />;
}

function OpenFile({ fileId, source, onSave }: FileProps) {
  const [parsed] = useState(() => parseMarkdown(source));
  const snapshot = useRef(parsed.snapshot);
  const { editor, error } = useEditorStatus({
    engine: "js",
    extensions: [FullPreset, rawBlock, rawMark],
    // With no body blocks, let the editor create its first editable paragraph.
    ...(parsed.doc.blocks.length ? { content: parsed.doc } : {}),
  });

  useLayoutEffect(() => {
    if (!editor) return;
    return editor.on("update", () => {
      const saved = serializeMarkdown(editor.getJSON(), snapshot.current);
      // Undo can restore the blocks after their original Markdown spelling was lost.
      const opening = parsed.snapshot.blocks;
      const restored =
        saved.snapshot.blocks.length === opening.length &&
        saved.snapshot.blocks.every((block, index) => {
          const original = opening[index];
          return original?.id === block.id && original.fingerprint === block.fingerprint;
        });
      snapshot.current = restored ? parsed.snapshot : saved.snapshot;
      onSave(fileId, snapshot.current.text);
    });
  }, [editor, fileId, onSave, parsed]);

  if (error) return <p role="alert">{error.message}</p>;
  return <Editor editor={editor} ariaLabel="Markdown file" />;
}
