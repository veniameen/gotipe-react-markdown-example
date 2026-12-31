# Which Markdown checkbox passed the test?

[Download the December 21, 2026 checker](gotipe-markdown-check.zip) · [Source at dcdf1e5](https://github.com/veniameen/gotipe-react-markdown-example/tree/dcdf1e57635d083b51b53a502ce9bd3e291e2828/scripts)

In [the article](https://gotipe.hashnode.dev/which-markdown-checkbox-passed-the-test), a heading moves task **0042** to line 5. Why does the check on line 4 still pass?

The original ZIP has this [SHA-256 checksum](gotipe-markdown-check.zip.sha256).

```text
7a8d2b7b6b5c5c15f3a69b60708217ab4c6bea6ef445d3fbcc34291fbb520fa7
```

Extract it into a fresh folder. With Node.js 24 and a POSIX shell, run the article’s four command blocks in order from `gotipe-markdown-check/`. The third exits with status 2 because the edited copy is missing the heading. The fourth passes on line 5.

The archive includes `@gotipe/core` 0.1.6 and `@gotipe/markdown` 0.1.3. See `NOTICES.txt` inside for the MIT licenses and third-party notices.

For your own files, use the [current checker](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip) and its [checksum](https://veniameen.github.io/gotipe-react-markdown-example/gotipe-markdown-check.zip.sha256). The archived version can lose indentation when toggling a task in memory.

The GoTipe team wrote this guide with AI assistance.
