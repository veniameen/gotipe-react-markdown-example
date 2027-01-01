import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { chromium } from "playwright-core";

// Use the shipped task's process arguments without changing the developer's IDE settings.
async function start(t, home, file) {
  const root = join(home, "gotipe-local-note");
  const task = JSON.parse(await readFile(join(root, "task.json"), "utf8"));
  assert.equal(task.type, "process");
  assert.equal(task.command, "node");
  const args = task.args.map(arg => arg.replaceAll("${userHome}", () => home).replaceAll("${file}", () => file));
  assert.deepEqual(args, [join(root, "open-note.mjs"), "--", file]);
  const child = spawn(process.execPath, args, { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
  const result = once(child, "close");
  t.after(() => { if (child.exitCode === null) child.kill(); });
  let stderr = "";
  child.stderr.on("data", data => { stderr += data; });
  const input = createInterface({ input: child.stdout });
  const address = await Promise.race([
    once(input, "line").then(([line]) => line),
    result.then(() => undefined),
  ]);
  assert.match(address ?? "", /^http:\/\/127\.0\.0\.1:\d+\/[\w-]{32}\/$/);
  return { address, async closed() {
    assert.deepEqual(await result, [0, null]);
    assert.equal(stderr, "");
  }};
}

async function download(page) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Save a copy" }).click(),
  ]);
  assert.equal(file.suggestedFilename(), "note-copy.md");
  return readFile(await file.path());
}

test("open a saved file from the extracted task and edit after the local server exits", { timeout: 35000 }, async t => {
  const home = await mkdtemp(join(tmpdir(), "GoTipe task "));
  t.after(() => rm(home, { recursive: true, force: true }));
  execFileSync("unzip", ["-q", "dist/gotipe-local-note.zip", "-d", home]);
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const text = "\uFEFF---\r\nkind: draft\r\n---\r\n\r\n## План\r\n- [ ] Review [links](./help.md)\r\n\r\n## Mobile 🧭\r\n- [ ] Review [links](./help.md)\r\n\r\n![pixel](https://assets.example/tracker.png)\r\n\r\n</head><script>alert(1)</script>\r\n";
  for (const [label, original] of [["repeated tasks", text], ["empty document", ""]]) {
    await t.test(label, async run => {
      const file = join(home, "План & ship $1.md");
      await writeFile(file, original);
      const { address, closed } = await start(run, home, file);
      const page = await browser.newPage({ serviceWorkers: "block", locale: "en-US" });
      run.after(() => page.close({ runBeforeUnload: false }));
      const errors = [];
      const requests = [];
      page.on("pageerror", e => errors.push(e.message));
      page.on("dialog", async d => { errors.push(d.type()); await d.dismiss(); });
      await page.route("**/*", route => {
        const url = route.request().url();
        if (url.startsWith(address)) {
          requests.push(url.slice(address.length));
          return route.continue();
        }
        errors.push("unexpected network request");
        return route.abort();
      });
      const response = await page.goto(address);
      assert.equal(response.status(), 200);
      assert.equal(response.headers()["cache-control"], "no-store");
      await page.getByRole("textbox", { name: "Page", exact: true }).waitFor();
      await closed();
      assert.equal(await page.locator('meta[name="gotipe-local-note"]').count(), 0);
      assert.equal(await page.getByText("Ship Friday.", { exact: true }).count(), 0);
      assert.deepEqual(await download(page), Buffer.from(original));
      if (original) {
        const tasks = page.getByRole("checkbox");
        assert.equal(await tasks.count(), 2);
        await tasks.nth(1).click();
        const expected = original.replace("🧭\r\n- [ ]", "🧭\r\n- [x]");
        assert.notEqual(expected, original);
        assert.deepEqual(await download(page), Buffer.from(expected));
      }
      assert.deepEqual(await readFile(file), Buffer.from(original));
      assert.equal(requests.length, 3);
      assert.deepEqual(errors, []);
    });
  }
});
