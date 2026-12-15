import { useEffect, useState } from "react";
import { MarkdownFile } from "./MarkdownFile";
import { openDrafts } from "./tabDrafts";

const notes: Record<string, string> = {
  "a.md": "---\r\ntitle: Alpha\r\n---\r\n\r\n__Keep this__\r\n\r\nDraft A\r\n",
  "b.md": "---\ntitle: Beta\n---\n\n__Keep that__\n\nDraft B\n",
};

export default function App() {
  const [drafts] = useState(() => {
    const tab = new URLSearchParams(location.search).get("autosave") === "tab";
    return openDrafts(notes, tab ? () => window.sessionStorage : undefined);
  });
  const [files, setFiles] = useState(drafts.files);
  const [active, setActive] = useState("a.md");
  const [unsaved, setUnsaved] = useState<string[]>([]);

  const atRisk = unsaved.length > 0;
  useEffect(() => {
    if (!atRisk) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [atRisk]);

  function save(id: string, text: string) {
    setFiles((previous) => ({ ...previous, [id]: text }));
    if (drafts.mode === "memory") return;
    const saved = drafts.write?.(id, text) ?? false;
    setUnsaved((previous) => {
      if (saved) return previous.includes(id) ? previous.filter((file) => file !== id) : previous;
      return previous.includes(id) ? previous : [...previous, id];
    });
  }

  return (
    <main>
      {Object.keys(files).map((id) => (
        <button key={id} type="button" onClick={() => setActive(id)}>{id}</button>
      ))}
      <MarkdownFile fileId={active} source={files[active] ?? ""} onSave={save} />
      {drafts.mode === "unavailable" ? (
        <p role="alert">This tab could not read drafts. Autosave is off. Copy your edits before reloading.</p>
      ) : unsaved.length ? (
        <p role="alert">Could not save {unsaved.join(", ")}. Copy your edits before reloading.</p>
      ) : null}
      <pre>{JSON.stringify(files, null, 2)}</pre>
      {!atRisk && drafts.mode === "tab" ? (
        <p>Tab autosave is on. Reload this tab and check both strings. Use sample text only.</p>
      ) : drafts.mode === "memory" ? (
        <p>Changes stay in this tab until you reload. Use sample text only.</p>
      ) : null}
    </main>
  );
}
