// The hosted /editor/ path is always the file example. The Vite starter has its own router.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MarkdownFile } from "./markdown-file";
import "@gotipe/theme/base.css";
import "@gotipe/theme/theme.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main>
      <MarkdownFile />
      <p style={{ textAlign: "center", fontFamily: "var(--gt-font-ui)", fontSize: "var(--gt-ui-small)" }}>
        How did the edit go?{" "}
        <a
          href="https://docs.google.com/forms/d/e/1FAIpQLSd_CdryJMyw_1_iylJK2gUJvXXh-iW1sQ2OmncSuA1cu9CBGg/viewform"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "var(--gt-link)" }}
        >
          Answer one question (no sign-in)
        </a>
      </p>
    </main>
  </StrictMode>,
);
