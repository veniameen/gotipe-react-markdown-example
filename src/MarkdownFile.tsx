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
    content: parsed.doc,
  });

  useLayoutEffect(() => {
    if (!editor) return;
    return editor.on("update", () => {
      const saved = serializeMarkdown(editor.getJSON(), snapshot.current);
      snapshot.current = saved.snapshot;
      onSave(fileId, saved.text);
    });
  }, [editor, fileId, onSave]);

  if (error) return <p role="alert">{error.message}</p>;
  return <Editor editor={editor} ariaLabel="Markdown file" />;
}
