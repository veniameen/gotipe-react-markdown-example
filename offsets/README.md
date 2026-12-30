# Which offset follows 🚀 in a Markdown editor?

[Download the source ZIP](https://raw.githubusercontent.com/veniameen/gotipe-react-markdown-example/main/offsets/GoTipe-Rust-UTF16.zip) · [SHA-256 checksum](https://raw.githubusercontent.com/veniameen/gotipe-react-markdown-example/main/offsets/GoTipe-Rust-UTF16.zip.sha256)

Extract the ZIP and open `gotipe-offset-check` in a terminal. In a source checkout, open `offsets`. Use Node.js 24 and npm.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node offsets.mjs
```

Look for `🚀 U 17:00TC` in both runs. How did the new time end up inside UTC?

The install downloads three pinned npm packages. Then `offsets.mjs` runs offline with a synthetic document in memory. The JavaScript program calls both GoTipe engines, JS and Rust/WASM. It checks which engine loaded and compares the intended edit with the expected bytes from replacing 16:30 with 17:00 in the original source. The program prints eight lines and exits with an error on any mismatch.

## Read the result

The first paragraph is `🚀 16:30 UTC`. One transaction deletes the space and time at UTF-16 range `[2, 8)`, leaving `🚀 UTC`. Its second step inserts `" 17:00"`. Only the insertion offset changes.

| Rust expression on the prefix `"🚀"` | Offset | Result in both modes |
| --- | ---: | --- |
| `prefix.chars().count()` | 1 | The insertion splits a surrogate pair. The transaction fails and the original time stays. |
| `prefix.len()` | 4 | The position after U is valid. The text becomes `🚀 U 17:00TC`. |
| `prefix.encode_utf16().count()` | 2 | The intended result is `🚀 17:00 UTC`. |

For a Rust string slice ending at the insertion point, count UTF-16 code units from the beginning of that block. JavaScript already uses those units for string length. A valid position alone cannot tell the editor where the author intended the text to go.

The script undoes the misplaced edit before trying offset 2. After undo and redo it compares all 67 UTF-8 bytes using the original Markdown snapshot. The checks cover the byte order mark, CRLF line endings, front matter and double underscores around the decomposed word Café.

## Trace the WASM calls

```sh
node trace-wasm.mjs
node no-wasm-control.mjs
```

The first script loads the published Rust binary and counts calls to `WasmEditor.apply` in a separate run of the same paragraph. The shared TypeScript checks reject offset 1 before that call. Offsets 4 and 2 each reach it once. The second script simulates an unavailable WASM package in its own process. It verifies that explicit WASM fails with `WASM_INIT_FAILED` while JS works.

## Check the counts in Rust

The optional `prefix.rs` program independently checks the three counts for the rocket. It runs without loading either editor engine. With a Rust compiler, run

```sh
rustc --edition 2021 prefix.rs -o prefix
./prefix
```

[UTF-16 offsets](https://gotipe.com/docs/concepts/transactions/#offsets-are-utf-16) · [Choosing an engine](https://gotipe.com/docs/getting-started/engines/#choose-an-engine) · [Saving with a Markdown snapshot](https://gotipe.com/docs/conversion/markdown/)

This [MIT-licensed example](LICENSE-MIT) was prepared with AI assistance. The three pinned npm packages are also MIT-licensed.
