import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chromium } from "playwright-core";

// Exercise the packaged page with its own CSP, before deploying it.
const base = "https://example.test/gotipe-react-markdown-example/editor/";
const source = "\uFEFF---\r\nkind: draft\r\n---\r\n\r\n## Сайт\r\n- [ ] Review [links](./plan.md)\r\n\r\n## Mobile 🧭\r\n- [ ] Review [links](./plan.md)\r\n";
const expected = source.replace("🧭\r\n- [ ]", "🧭\r\n- [x]");

async function openFile(page, buffer, activate = () => page.keyboard.press("Control+o")) {
  const [picker] = await Promise.all([page.waitForEvent("filechooser"), activate()]);
  await picker.setFiles({ name: "plan.md", mimeType: "text/markdown", buffer });
}

async function saveCopy(page, activate = () => page.keyboard.press("Control+s")) {
  const [download] = await Promise.all([page.waitForEvent("download"), activate()]);
  assert.equal(download.suggestedFilename(), "note-copy.md");
  return readFile(await download.path());
}

async function checkSample(page) {
  const box = page.getByRole("checkbox");
  const save = page.getByRole("button", { name: "Save a copy", exact: true });
  const open = page.getByRole("button", { name: "Open .md", exact: true });
  await page.getByText("Use Open .md to reopen the download.", { exact: false }).waitFor();
  const original = await saveCopy(page, () => save.click());
  const marker = original.indexOf("- [ ] Review the release notes");
  assert.notEqual(marker, -1);
  const checked = Buffer.from(original);
  checked[marker + 3] = 120; // Change only the space within [ ] to x.
  await box.click();
  const saved = await saveCopy(page, () => save.click());
  assert.deepEqual(saved, checked);
  const previous = await box.elementHandle();
  await openFile(page, saved, () => open.click());
  await page.waitForFunction(element => !element.isConnected, previous);
  assert.equal(await box.isChecked(), true);
  assert.deepEqual(await saveCopy(page), saved);
}

async function checkTableEscape(page, open, save) {
  const original = await readFile("dist/handoff.md");
  assert.deepEqual(original, await readFile("samples/HANDOFF.md"));
  const expected = Buffer.from(original);
  assert.equal(expected.length, 118);
  assert.equal(expected[22], 32);
  expected[22] = 120;
  const verifyRow = async () => {
    const row = page.getByRole("row").filter({ hasText: "Docs" });
    await row.waitFor();
    assert.deepEqual(await row.locator("td").allInnerTexts(), ["Docs | Beta", "Jo"]);
  };
  await openFile(page, original, () => open.tap());
  await page.getByRole("heading", { name: "Release handoff" }).waitFor();
  await verifyRow();
  const task = page.getByRole("checkbox");
  assert.equal(await task.isChecked(), false);
  await task.tap();
  const copy = await saveCopy(page, () => save.tap());
  assert.deepEqual(copy, expected);
  const old = await task.elementHandle();
  await openFile(page, copy, () => open.tap());
  await page.waitForFunction(element => !element.isConnected, old);
  assert.equal(await task.isChecked(), true);
  await verifyRow();
  assert.deepEqual(await saveCopy(page), expected);
}

async function checkLinkedNotes(page, open, save) {
  const extract = name => execFileSync("unzip", ["-p", "dist/gotipe-linked-notes.zip", "gotipe-linked-notes/" + name]);
  const original = extract("SIGNOFF.md");
  assert.deepEqual(original, await readFile("samples/SIGNOFF.md"));
  assert.match(original.toString(), /\[Web deployment\]\(\.\/RUNBOOK\.md#production-deployment\)/);
  assert.match(extract("RUNBOOK.md").toString(), /^## Production deployment$/m);
  const expected = Buffer.from(original);
  assert.equal(original.indexOf("## Web\n\n- [ ] Check the build") + "## Web\n\n- [".length, 67);
  expected[67] = 120; // cmp -l numbers bytes from 1.
  await openFile(page, original, () => open.tap());
  await page.getByRole("heading", { name: "Release checklist" }).waitFor();
  const boxes = page.getByRole("checkbox");
  assert.equal(await boxes.count(), 2);
  await boxes.nth(1).tap();
  const copy = await saveCopy(page, () => save.tap());
  assert.deepEqual(copy, expected);
  const old = await boxes.first().elementHandle();
  await openFile(page, copy, () => open.tap());
  await page.waitForFunction(element => !element.isConnected, old);
  assert.equal(await boxes.first().isChecked(), false);
  assert.equal(await boxes.nth(1).isChecked(), true);
  assert.deepEqual(await saveCopy(page), expected);
}

async function checkHeadingRename(page) {
  const original = await readFile("dist/runbook.md");
  assert.deepEqual(original, await readFile("samples/RUNBOOK.md"));
  await openFile(page, original);
  const title = page.getByRole("heading", { name: "Production deployment", exact: true });
  await title.dblclick({ position: { x: 25, y: 10 } });
  assert.equal(await page.evaluate(() => getSelection().toString()), "Production");
  await page.keyboard.type("Staging");
  const saved = await saveCopy(page);
  const text = saved.toString();
  assert.equal(text, original.toString().replace("## Production deployment", "## Staging deployment"));
  assert.ok(text.includes("title: Production deployment"));
  assert.ok(text.includes("[Jump to deployment](#production-deployment)"));
  const edited = await page.getByRole("heading", { name: "Staging deployment" }).elementHandle();
  await openFile(page, saved);
  await page.waitForFunction(element => !element.isConnected, edited);
  assert.deepEqual(await saveCopy(page), saved);
  const reviewed = text.replace("title: Production", "title: Staging")
    .replace("(#production-deployment)", "(#staging-deployment)");
  assert.equal(await readFile("samples/STAGING.md", "utf8"), reviewed);
}

async function checkUnderline(page) {
  const original = await readFile("dist/underline.md");
  assert.deepEqual(original, await readFile("samples/UNDERLINE.md"));
  const text = original.toString();
  assert.match(text.split("\n")[8], /^- \[ \] Review the /);
  const editor = page.locator("[contenteditable=true]").first();
  const task = page.getByRole("checkbox");
  await openFile(page, original);
  await page.getByRole("heading", { name: "Release note" }).waitFor();
  assert.equal(await task.isChecked(), false);
  await task.click();
  const copy = await saveCopy(page);
  assert.deepEqual(copy, Buffer.from(text.replace("- [ ]", "- [x]")));
  const previous = await task.elementHandle();
  await openFile(page, copy);
  await page.waitForFunction(element => !element.isConnected, previous);
  assert.equal(await task.isChecked(), true);
  assert.ok((await editor.innerText()).includes("++Friday++"));
  assert.deepEqual(await editor.locator("u").allTextContents(), ["Friday"]);
  assert.deepEqual(await saveCopy(page), copy);
}

test("the published editor opens a file with or without query parameters", async (t) => {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  for (const suffix of ["", "?markdown", "?utm_source=docs#file"]) {
    await t.test(base + suffix, async (run) => {
      const context = await browser.newContext({ serviceWorkers: "block", hasTouch: true });
      context.setDefaultTimeout(6500);
      const failures = [];
      context.on("weberror", event => failures.push(event.error().message));
      await context.route("**/*", async route => {
        const url = new URL(route.request().url());
        const name = url.pathname.slice(new URL(base).pathname.length);
        if (route.request().method() !== "GET" || !url.href.startsWith(base) || (name && !/^assets\/[\w-]+\.(?:css|js)$/.test(name))) {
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
      if (suffix === "?markdown") {
        await checkSample(page);
        assert.equal(opens, 1);
        opens = 0;
      }
      await openFile(page, Buffer.from(source));
      await page.getByRole("heading", { name: "Mobile 🧭" }).waitFor();
      assert.equal(await page.getByText("Is the task still checked?", { exact: false }).count(), 0);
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
      if (suffix === "?markdown") {
        // The sample's shortcut instructions disappear when a real document replaces it.
        const open = page.getByRole("button", { name: "Open .md", exact: true });
        const save = page.getByRole("button", { name: "Save a copy", exact: true });
        const long = Buffer.from(source + "\r\nDetails\r\n".repeat(28));
        const edited = Buffer.from(expected + "\r\nDetails\r\n".repeat(28));
        for (const width of [320, 375, 768, 1024, 1440]) {
          await page.setViewportSize({ width, height: 800 });
          const previous = await boxes.first().elementHandle();
          await openFile(page, long, () => open.tap());
          await page.waitForFunction(element => !element.isConnected, previous);
          await boxes.nth(1).tap();
          const saved = await saveCopy(page, () => save.tap());
          assert.deepEqual(saved, edited);
          const changed = await boxes.nth(1).elementHandle();
          await openFile(page, saved, () => open.tap());
          await page.waitForFunction(element => !element.isConnected, changed);
          assert.equal(await boxes.nth(1).isChecked(), true);
          const [left, right, question] = await Promise.all([open, save, invitation].map(item => item.boundingBox()));
          assert.ok(left && right && question);
          assert.ok(left.x >= 0 && left.x + left.width <= right.x && right.x + right.width <= question.x);
          assert.ok(question.x + question.width <= width && Math.abs(left.y - question.y) < 5);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          assert.equal(await invitation.getAttribute("href"), form);
        }
        assert.equal(opens, 12);
        // Fallback fonts differ between Linux and macOS. Leave room for a wide font too.
        await page.setViewportSize({ width: 320, height: 800 });
        const wide = await page.addStyleTag({ content: ".file-actions { font-family: monospace; }" });
        const saveRect = await save.boundingBox();
        const feedbackRect = await invitation.boundingBox();
        assert.ok(saveRect && feedbackRect && saveRect.x + saveRect.width <= feedbackRect.x);
        assert.ok(feedbackRect.x + feedbackRect.width <= 320 && Math.abs(saveRect.y - feedbackRect.y) < 5);
        await wide.evaluate(element => element.remove());
        // Replay the short walkthrough with the actual public sample.
        const checklist = await readFile("dist/touch/release.md");
        const webOnly = Buffer.from(checklist);
        assert.equal(webOnly[71], 32);
        webOnly[71] = 120;
        await page.setViewportSize({ width: 375, height: 812 });
        await openFile(page, checklist, () => open.tap());
        await page.getByRole("heading", { name: "Web", exact: true }).waitFor();
        await boxes.nth(1).tap();
        const saved = await saveCopy(page, () => save.tap());
        assert.deepEqual(saved, webOnly);
        const webTask = await boxes.nth(1).elementHandle();
        await openFile(page, saved, () => open.tap());
        await page.waitForFunction(element => !element.isConnected, webTask);
        assert.equal(await boxes.first().isChecked(), false);
        assert.equal(await boxes.nth(1).isChecked(), true);
        await run.test("checking a task preserves the escaped pipe and owner column", async () => {
          await checkTableEscape(page, open, save);
        });
        await run.test("checking Web changes one byte and keeps the relative runbook link", async () => {
          await checkLinkedNotes(page, open, save);
        });
        await run.test("renaming a heading preserves the original link and title", async () => {
          await checkHeadingRename(page);
        });
        await run.test("both date spellings survive but only the HTML date is underlined", async () => {
          await checkUnderline(page);
        });
      }
      await page.close();
      assert.deepEqual(failures, []);
    });
  }
});
