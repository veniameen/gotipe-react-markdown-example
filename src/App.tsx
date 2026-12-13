import { useState } from "react";
import { MarkdownFile } from "./MarkdownFile";

const notes: Record<string, string> = {
  "a.md": "---\r\ntitle: Alpha\r\n---\r\n\r\n__Keep this__\r\n\r\nDraft A\r\n",
  "b.md": "---\ntitle: Beta\n---\n\n__Keep that__\n\nDraft B\n",
};

export default function App() {
  const [files, setFiles] = useState(notes);
  const [active, setActive] = useState("a.md");
  return (
    <main>
      {Object.keys(files).map((id) => (
        <button key={id} type="button" onClick={() => setActive(id)}>{id}</button>
      ))}
      <MarkdownFile
        fileId={active}
        source={files[active] ?? ""}
        onSave={(id, text) => setFiles((previous) => ({ ...previous, [id]: text }))}
      />
      <pre>{JSON.stringify(files, null, 2)}</pre>
    </main>
  );
}
