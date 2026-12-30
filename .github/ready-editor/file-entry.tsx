// The hosted /editor/ path is always the file example. The Vite starter has its own router.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MarkdownFile } from "./markdown-file";
import "@gotipe/theme/base.css";
import "@gotipe/theme/theme.css";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main><MarkdownFile /></main>
  </StrictMode>,
);
