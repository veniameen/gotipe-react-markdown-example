# Open a saved Markdown file in GoTipe

From this folder, run the launcher with Node.js 24.2 or later in the 24.x line and a trusted local file.

```sh
node open-note.mjs -- "/path/to/your/notes.md"
```

Open the printed address in the same machine’s browser within 60 seconds.
The link works once. Keep the terminal private. Your terminal history may contain the file path. The address grants access to a copy of the file until the page loads or the launcher exits.
You can disconnect before running the command. No npm install is needed.

The launcher reads the saved UTF-8 bytes from one regular .md file up to 1 MiB.
It serves a snapshot and the editor on 127.0.0.1, then exits. The tab stays editable.
No folder is shared. Save a copy downloads `note-copy.md`. The app does not write
back to the original. Check the diff before replacing anything. Run the command
again if you close or reload the tab. Changes in an unsaved IDE buffer are outside
the snapshot. External links can take you to another site.

## From a local VS Code task

Put this folder at `~/gotipe-local-note` and review `task.json`. In VS Code, run
**Tasks: Open User Tasks**. Add the object in `task.json` to the existing
`tasks` array. Preserve your other tasks. Use a trusted installation of Node on
your PATH. Save the Markdown file in your local workspace before running
**Tasks: Run Task** → **GoTipe: open a saved Markdown copy**. Follow the
address in the terminal. The process receives the active file as one argument.

See the [VS Code task guide](https://code.visualstudio.com/docs/debugtest/tasks) and [file variables](https://code.visualstudio.com/docs/reference/variables-reference).
The task is an example for local workspaces. It has not been tested inside VS Code.
Remote workspaces, unsaved tabs, shared terminals and symlinks are outside this example.

GoTipe is maintained under MIT. See LICENSE-MIT and editor/licenses.txt.
AI assisted with the example, tests and instructions.
