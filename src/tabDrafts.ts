type Notes = Record<string, string>;
type Store = Pick<Storage, "getItem" | "setItem">;

export type Drafts = {
  files: Notes;
  mode: "memory" | "tab" | "unavailable";
  write?: (id: string, text: string) => boolean;
};

// Load each source before MarkdownFile parses it. Never write during React rendering.
export function openDrafts(initial: Notes, storage?: () => Store): Drafts {
  if (!storage) return { files: initial, mode: "memory" };

  const key = (id: string) => "gotipe:react-markdown-example:v1:" + id;
  try {
    const store = storage();
    const files = Object.fromEntries(
      Object.entries(initial).map(([id, source]) => [id, store.getItem(key(id)) ?? source]),
    );
    return {
      files,
      mode: "tab",
      write(id, text) {
        try {
          store.setItem(key(id), text);
          return true;
        } catch (error) {
          if (!(error instanceof DOMException)) throw error;
          return false;
        }
      },
    };
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    // A failed read could hide an existing draft. Leave storage untouched.
    return { files: initial, mode: "unavailable" };
  }
}
