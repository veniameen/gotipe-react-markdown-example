import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "playwright-core";

// Exercise the packaged page with its own CSP, before deploying it.
const base = "https://example.test/gotipe-react-markdown-example/editor/";
const source = "\uFEFF---\r\nkind: draft\r\n---\r\n\r\n## Сайт\r\n- [ ] Review [links](./plan.md)\r\n\r\n## Mobile 🧭\r\n- [ ] Review [links](./plan.md)\r\n";
const expected = source.replace("🧭\r\n- [ ]", "🧭\r\n- [x]");

async function openFile(page, buffer) {
  const [picker] = await Promise.all([page.waitForEvent("filechooser"), page.keyboard.press("Control+o")]);
  await picker.setFiles({ name: "plan.md", mimeType: "text/markdown", buffer });
}

async function saveCopy(page) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Control+s")]);
  assert.equal(download.suggestedFilename(), "note-copy.md");
  return readFile(await download.path());
}

test("the published editor opens a file with or without query parameters", async (t) => {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  for (const suffix of ["", "?markdown", "?utm_source=docs#file"]) {
    await t.test(base + suffix, async (run) => {
      const context = await browser.newContext({ serviceWorkers: "block" });
      context.setDefaultTimeout(6500);
      const failures = [];
      context.on("weberror", event => failures.push(event.error().message));
      await context.route("**/*", async route => {
        const url = new URL(route.request().url());
        const name = url.pathname.slice(new URL(base).pathname.length);
        if (!url.href.startsWith(base) || (name && !/^assets\/[\w-]+\.(?:css|js)$/.test(name))) {
          failures.push(url.href);
          return route.abort();
        }
        await route.fulfill({ path: "dist/editor/" + (name || "index.html") });
      });
      run.after(() => context.close());
      const page = await context.newPage();
      // Keep chooser interception active across both shortcuts.
      let opens = 0;
      page.on("filechooser", () => { opens += 1; });
      await page.goto(base + suffix);
      await page.getByRole("heading", { name: "Release plan" }).waitFor();
      assert.equal(page.url(), base + suffix);
      await openFile(page, Buffer.from(source));
      await page.getByRole("heading", { name: "Mobile 🧭" }).waitFor();
      const boxes = page.getByRole("checkbox");
      assert.equal(await boxes.count(), 2);
      await boxes.nth(1).click();
      const copy = await saveCopy(page);
      assert.deepEqual(copy, Buffer.from(expected));
      const originalBox = await boxes.nth(1).elementHandle();
      page.once("dialog", dialog => dialog.accept());
      await openFile(page, copy);
      await page.waitForFunction(element => !element.isConnected, originalBox);
      await page.getByRole("checkbox", { checked: true }).waitFor();
      assert.equal(await boxes.first().isChecked(), false);
      assert.equal(await boxes.nth(1).isChecked(), true);
      assert.deepEqual(await saveCopy(page), copy);
      assert.equal(opens, 2);
      const readme = await readFile("README.md", "utf8");
      const form = readme.match(/https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/viewform/)?.[0];
      assert.ok(form, "Missing public feedback URL");
      const invitation = page.getByRole("link", { name: "Answer one question (no sign-in)" });
      assert.equal(await invitation.count(), 1);
      assert.ok(await invitation.isVisible());
      assert.equal(await invitation.getAttribute("href"), form);
      assert.equal(await invitation.getAttribute("rel"), "noopener noreferrer");
      assert.equal(await invitation.getAttribute("target"), "_blank");
      assert.equal(await invitation.evaluate(link => link.closest("[contenteditable]")), null);
      assert.equal(await page.locator('a[href*="docs.google.com/forms"]').count(), 1);
      await page.close();
      assert.deepEqual(failures, []);
    });
  }
});
