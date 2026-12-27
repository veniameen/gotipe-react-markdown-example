type Notes = Record<string, string>;
type Store = Pick<Storage, "getItem" | "setItem">;
type Saved = { source: string; draft: string; recovered: string[] };

export type Drafts = {
  files: Notes;
  mode: "memory" | "tab" | "unavailable";
  write?: (id: string, text: string) => boolean;
};

function decode(raw: string): Saved {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new DOMException("Unreadable tab draft", "DataError");
  }
  if (typeof value !== "object" || value === null ||
      !("source" in value) || typeof value.source !== "string" ||
      !("draft" in value) || typeof value.draft !== "string" ||
      !("recovered" in value) || !Array.isArray(value.recovered) ||
      !value.recovered.every((text: unknown) => typeof text === "string")) {
    throw new DOMException("Invalid tab draft", "DataError");
  }
  return { source: value.source, draft: value.draft, recovered: value.recovered };
}

function restore(source: string, raw: string | null, legacy: string | null): Saved {
  // A v1 draft was plain Markdown. It contains no evidence of what the user opened.
  if (raw === null) {
    return { source, draft: source, recovered: legacy === null || legacy === source ? [] : [legacy] };
  }
  const saved = decode(raw);
  if (source === saved.source) return saved;
  if (saved.draft !== saved.source && saved.draft !== source) saved.recovered.push(saved.draft);
  return { source, draft: source, recovered: saved.recovered };
}

// Load each source before MarkdownFile parses it. Never write during React rendering.
export function openDrafts(initial: Notes, storage?: () => Store): Drafts {
  if (!storage) return { files: initial, mode: "memory" };

  let store: Store;
  try {
    store = storage();
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    return { files: initial, mode: "unavailable" };
  }

  let unreadable = false;
  const files = { ...initial };
  const writers = new Map<string, (text: string) => boolean>();
  for (const [id, source] of Object.entries(initial)) {
    const key = "gotipe:react-markdown-example:v2:" + id;
    const oldKey = "gotipe:react-markdown-example:v1:" + id;
    let raw: string | null;
    let legacy: string | null;
    let saved: Saved;
    try {
      raw = store.getItem(key);
      legacy = raw === null ? store.getItem(oldKey) : null;
      saved = restore(source, raw, legacy);
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      unreadable = true;
      continue;
    }

    // Store the current edit and its recovered siblings in one write per source file.
    function commit(next: Saved) {
      if (store.getItem(key) !== raw || (raw === null && store.getItem(oldKey) !== legacy)) return false;
      const encoded = JSON.stringify(next);
      store.setItem(key, encoded);
      raw = encoded;
      saved = next;
      return true;
    }

    files[id] = saved.draft;
    writers.set(id, (draft) => commit({ ...saved, draft }));
    let number = 1;
    saved.recovered.forEach((text, index) => {
      let name: string;
      do {
        name = id + " (recovered " + number++ + ")";
      } while (Object.hasOwn(files, name));
      files[name] = text;
      writers.set(name, (edit) => {
        const recovered = saved.recovered.slice();
        recovered[index] = edit;
        return commit({ ...saved, recovered });
      });
    });
  }
  // Let the reader copy every readable draft without risking a write over missing data.
  if (unreadable) return { files, mode: "unavailable" };
  return {
    files,
    mode: "tab",
    write(id, text) {
      try {
        return writers.get(id)?.(text) ?? false;
      } catch (error) {
        if (!(error instanceof DOMException)) throw error;
        return false;
      }
    },
  };
}
