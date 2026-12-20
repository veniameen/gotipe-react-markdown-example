# Check a task without rewriting its neighbors

In [CHECKLIST.md](CHECKLIST.md), the first task links here. The next one has
a bold ID with leading zeros. From the project root, run

```sh
node scripts/check-plan.mjs samples/CHECKLIST.md --toggle 4
```

The expected result changes `[ ]` to `[x]` on the fourth line. If GoTipe also
rewrites this link or drops a zero from **0042**, the byte comparison fails.
The checker never writes to the file, so you can run the same command again.

For your own file, choose the task you want to test. Change the path and
line number in the command. See the [local instructions](../README.md) for
limits and ways to describe the result without sharing the document.
