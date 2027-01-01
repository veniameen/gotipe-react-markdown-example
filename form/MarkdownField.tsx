"use client";

import { useState } from "react";
import { MarkdownFile } from "../src/MarkdownFile";

type Props = {
  name: string;
  defaultValue: string;
  readOnly?: boolean;
  disabled?: boolean;
};

export function MarkdownField({ name, defaultValue, readOnly, disabled }: Props) {
  const [markdown, setMarkdown] = useState(defaultValue);
  const [review, setReview] = useState(false);
  const locked = readOnly || disabled;

  return (
    <>
      <input type="hidden" name={name} value={markdown} disabled={disabled} />
      {!locked && (
        <>
          <button type="button" onClick={() => setReview(!review)}>
            {review ? "Back to editing" : "Review Markdown"}
          </button>
          <div hidden={review}>
            <MarkdownFile
              fileId={name}
              source={markdown}
              onSave={(_, text) => setMarkdown(text)}
            />
          </div>
        </>
      )}
      {(locked || review) && <pre>{markdown}</pre>}
    </>
  );
}
