import { readFileSync } from "node:fs";

const load = name => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
export const short = load("first.json");
export const reviewed = load("reviewed.json");
export const initial = "# Release 42\n\nOwner: Jo\n\n## Mobile review\n\nStatus: queued.\n";
export const current = "# Release 42\n\nOwner: Casey\n\n## Web review\n\nStatus: queued.\n\n## Mobile review\n\nStatus: queued.\n";
export const changed = current.replace("Mobile review\n\nStatus: queued.", "Mobile review\n\nStatus: blocked.");
export const expected = current.replace("Mobile review\n\nStatus: queued.", "Mobile review\n\nStatus: ready.");
