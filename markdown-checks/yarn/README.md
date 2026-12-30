# Check the bytes of a Markdown edit in Yarn

1. Open the [Yarn package playground](https://yarnpkg.com/package/@gotipe/markdown/playground) in a desktop browser. Wait for the Node.js welcome message and the `>` prompt. The earlier “Sandbox ready” status appears while Yarn is still installing packages.
2. Enter the single line from [one-byte.js](./one-byte.js) in the terminal and press Enter. Yarn preloads the package exports. No account or local install was needed.

Expected output

```text
26 26 [ [ 19, 32, 120 ] ] "Notes\r\n=====\r\n\r\n- [x] Ship"
```

Both UTF-8 buffers have 26 bytes. The only difference is at zero-based offset 19, where a space (32) becomes `x` (120). The underlined heading, CRLF line endings and lack of a final newline survive this edit. The Node prompt also prints `undefined` for the return value of `console.log`.

The example parses a fixed string, checks the task on a separate copy of the parsed document, then serializes with the original snapshot. It uses the standalone Markdown codec. It does not open a file, run a live editor or exercise undo. For the editor, [try the React example](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown).

Verified in an isolated guest browser on 2026-12-30 UTC with Yarn 6.0.0-rc.25, Node.js v26.15.1 and @gotipe/markdown 0.1.4.

The terminal may take a moment to initialize. Use the fixed example here. Keep private documents out of online sandboxes.

Prepared by the GoTipe team with AI assistance.
