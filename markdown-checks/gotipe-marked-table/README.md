# Which pump gets six retries?

Two Markdown tables both say `| Pump | 4 |`. You want to raise the outlet limit to six. Before you save, someone adds a bypass table at the top, renames **Outlet** to **Return line** and changes **Retries** to **Retry limit**. The second table now describes the inlet.

## Run the check

Use Node.js 24 and npm in the extracted folder.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node update.mjs
```

The first `STOP` is intentional. The old proposal no longer matches the source. The example simulates a fresh review and reports one changed byte at offset 320, counting from zero. It also checks the outlet in the middle of the document. The remaining `STOP` lines are expected refusals. A failed check exits with a nonzero status.

## How the example finds the outlet

The file author puts this exact comment above the intended table.

```md
## Return line

<!-- table:outlet -->

| Device | Retry limit |
| --- | --- |
| Pump | 4 |
| Fan | 2 |
```

The comment is a convention for these files. GoTipe preserves it as a raw block. The example requires one marker followed by a top-level table, two columns, a recognized header, one Pump row and the expected value. The author has approved both column labels for this example. Moving the only marker to the wrong table can still direct the edit there. Review its placement.

The editor changes one cell in one transaction. The script compares the entire UTF-8 output with an independent replacement inside the marked table's source range. That includes the byte order mark, CRLF line endings and the other tables. Try the compact separator `|---|---|`. Reserializing it adds spaces, so the final check refuses that extra change.

Everything runs in memory after installation. No document is written. In a real app, check the reviewed revision and save the update in one atomic operation. A separate read and write can race another editor.

Tested with the MIT packages `@gotipe/markdown@0.1.4` and `@gotipe/core@0.1.7` using the JS engine. This synthetic example was prepared with AI assistance.
