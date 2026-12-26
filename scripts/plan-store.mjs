import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";

// Node host only. The caller owns the SQLite connection and authorizes each operation.
export function planStore(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      revision TEXT NOT NULL,
      markdown BLOB NOT NULL
    ) STRICT
  `);
  const insert = db.prepare("INSERT INTO plans (id, revision, markdown) VALUES (?, ?, ?)");
  const select = db.prepare("SELECT revision, markdown FROM plans WHERE id = ?");
  // Checking the revision in a separate SELECT would leave time for another writer.
  const replace = db.prepare(`
    UPDATE plans SET revision = ?, markdown = ?
    WHERE id = ? AND revision = ?
  `);
  const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

  return {
    create(id, text) {
      const revision = randomUUID();
      insert.run(key(id), revision, encode(text));
      return { id, revision, text };
    },
    read(id) {
      const row = select.get(key(id));
      return row ? { id, revision: row.revision, text: utf8.decode(row.markdown) } : null;
    },
    save({ id, revision }, text) {
      const next = randomUUID();
      const { changes } = replace.run(next, encode(text), key(id), key(revision));
      if (Number(changes) === 0) return { status: "conflict" };
      return { status: "saved", file: { id, revision: next, text } };
    },
  };
}

function key(value) {
  if (typeof value !== "string" || !value || !value.isWellFormed() || value.includes("\0")) {
    throw new TypeError("Expected a nonempty file ID or revision without a zero byte");
  }
  return value;
}

// A BLOB preserves the entire UTF-8 string, including a BOM or embedded zero bytes.
function encode(text) {
  if (typeof text !== "string" || !text.isWellFormed()) throw new TypeError("Invalid Markdown string");
  return Buffer.from(text, "utf8");
}
