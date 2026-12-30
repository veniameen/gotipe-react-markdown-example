import { readFile } from "node:fs/promises";

if (process.argv.length !== 3) {
  console.error("Usage: node check.mjs <downloaded Markdown file>");
  process.exitCode = 2;
} else {
  try {
    const expected = await readFile(new URL("expected.md", import.meta.url));
    const actual = await readFile(process.argv[2]);
    if (expected.equals(actual)) {
      console.log(`PASS. All ${actual.length} bytes match the outlet edit.`);
    } else {
      let offset = 0;
      while (offset < expected.length && actual[offset] === expected[offset]) offset++;
      console.error(`REVIEW. First difference at byte offset ${offset} (counting from zero).`);
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`Could not read the comparison files (${error.code}).`);
    process.exitCode = 2;
  }
}
