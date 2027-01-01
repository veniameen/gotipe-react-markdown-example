// The hosted /editor/ path is always the file example. The Vite starter has its own router.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { decodeNote, MarkdownFile } from "./markdown-file";
import "@gotipe/theme/base.css";
import "@gotipe/theme/theme.css";
import "./styles.css";
import "./file-actions.css";

// Only the one-shot launcher supplies bytes. Never read a path or text from a URL.
function initialNote() {
  const marker = document.querySelector<HTMLMetaElement>('meta[name="gotipe-local-note"]');
  if (location.hostname !== "127.0.0.1" || !marker) return;
  marker.remove();
  const raw = atob(marker.content);
  return decodeNote(Uint8Array.from(raw, char => char.charCodeAt(0)));
}

const initial = initialNote();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main>
      <MarkdownFile initial={initial} actions={({ open, save }) => (
        <header className="file-actions">
          <div role="group" aria-label="Local Markdown file">
            <button type="button" onClick={open} aria-keyshortcuts="Control+O Meta+O"
              title="Open a local Markdown file (Ctrl+O or ⌘O)">Open .md</button>
            <button type="button" onClick={save} aria-keyshortcuts="Control+S Meta+S"
              title="Download note-copy.md (Ctrl+S or ⌘S)">Save a copy</button>
          </div>
          <a
            href="https://docs.google.com/forms/d/e/1FAIpQLSd_CdryJMyw_1_iylJK2gUJvXXh-iW1sQ2OmncSuA1cu9CBGg/viewform"
            aria-label="Answer one question (no sign-in)"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>Answer </span>one question<span> (no sign-in)</span>
          </a>
        </header>
      )} />
    </main>
  </StrictMode>,
);
