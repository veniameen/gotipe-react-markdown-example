# Did the right sensor change?

The two probes in this sample start with the same retry limit. Only the outlet should allow six retries. Leave the 4 in the inlet section and the 4 in the JSON baseline unchanged.

1. In [GoTipe guides by task](https://gotipe.hashnode.dev/page/guides-by-task), choose **Open the React editor** on a desktop browser. Keep the guide tab open.
2. Press Ctrl+O (⌘O on Mac) and choose `calibration.md` from the extracted folder.
3. Under **Calibration · Zürich / outlet**, select the 4 in **Maximum retries** and type 6.
4. Press Ctrl+S (⌘S) to download a copy. Reopen that copy with Ctrl+O (⌘O).
5. Check the inlet still says 4, the outlet says 6 and the JSON baseline is 4. Compare the download with `expected.md` to check the original line endings and Unicode characters too.

If you have Node.js, place your download beside these files and run the local check from that folder. Replace the filename if your browser renamed the copy.

```sh
node check.mjs note-copy.md
```

The check compares all 359 bytes. It prints only the result and the first differing byte offset on a mismatch. No installation or network connection is needed for the comparison.

This is synthetic sample data prepared with AI assistance.
