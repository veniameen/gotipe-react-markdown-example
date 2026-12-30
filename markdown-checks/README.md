# Did the right value change?

Pick a check. The first takes a file through a desktop editor. The others let you inspect the bytes from JavaScript.

| Start here | What to try | What should survive |
| --- | --- | --- |
| [Two sensors](calibration-check/README.md) | Open the supplied file in the [React demo](https://veniameen.github.io/gotipe-react-markdown-example/editor/?markdown). Change the outlet retry limit to 6. | The inlet and the JSON sample both keep 4. Compare all 359 bytes locally. |
| [Three similar tables](gotipe-marked-table/README.md) | Run the Node.js example. A new table shifts the old one, and an author renames a column. | The stale proposal stops. A fresh review changes one byte in the marked table. |
| [One checkbox in Yarn](yarn/README.md) | Paste a single line into a guest playground. | The heading and CRLF endings stay as written. Look for one byte at offset 19. |

The sensor and Yarn checks use the browser. The table check requires Node.js 24 and npm. The table marker is a file convention. Check where it sits before accepting an edit.

## Try your own file

In the React demo, open a trusted UTF-8 Markdown file up to 1 MiB. Change one value, download a copy and reopen it. Check the surrounding lines too.

[How did it go?](https://docs.google.com/forms/d/e/1FAIpQLSd_CdryJMyw_1_iylJK2gUJvXXh-iW1sQ2OmncSuA1cu9CBGg/viewform) The GoTipe team receives your choice. No sign-in, email address or document required.

The GoTipe team prepared these synthetic examples with AI assistance. The code is available under the [MIT license](LICENSE-MIT).
