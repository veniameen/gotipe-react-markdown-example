import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { build } from "vite";

// Reuse the repository's existing browser check dependency.
const require = createRequire(new URL("../.github/ready-editor/browser/package.json", import.meta.url));
const { chromium } = require("playwright-core");
const source = "## Draft 🧭\r\n\r\n- [ ] Send  [plan](./plan.md)  \r\n\r\n__Keep__  this. ";
const changed = source.replace("[ ]", "[x]");

// Build a throwaway consumer in memory. No dev server or remote requests.
async function bundle() {
  const entry = "form-consumer.tsx";
  const result = await build({
    configFile: false,
    logLevel: "error",
    build: { write: false, rollupOptions: { input: entry } },
    plugins: [{
      name: "form-consumer",
      resolveId(id) { if (id === entry) return id; },
      load(id) {
        if (id !== entry) return;
        return `
          import { StrictMode } from "react";
          import { createRoot } from "react-dom/client";
          import { MarkdownField } from "./form/MarkdownField";
          function submit(event) {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            document.querySelector("output").textContent = JSON.stringify([...data]);
          }
          createRoot(document.querySelector("main")).render(
            <StrictMode>
              <form onSubmit={submit}>
                <MarkdownField name="content" defaultValue={${JSON.stringify(source)}} />
                <MarkdownField name="reference" defaultValue="<b>plain text</b>" readOnly />
                <MarkdownField name="private" defaultValue="omit this" disabled />
                <button type="submit">Save</button>
              </form>
            </StrictMode>
          );
        `;
      },
    }],
  });
  const files = new Map();
  for (const chunk of result.output) {
    assert.equal(chunk.type, "chunk");
    files.set("/" + chunk.fileName, { contentType: "text/javascript", body: chunk.code });
    if (chunk.isEntry) files.set("/", {
      contentType: "text/html",
      body: `<meta charset="utf-8"><main></main><output></output><script type="module" src="/${chunk.fileName}"></script>`,
    });
  }
  return files;
}

test("FormData carries the Markdown through review and a second submission", async (t) => {
  const files = await bundle();
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const origin = "https://form.test";
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    const file = files.get(url.pathname);
    if (file && url.origin === origin && route.request().method() === "GET") return route.fulfill(file);
    errors.push(url.href);
    return route.abort();
  });
  await page.goto(origin);
  const toggle = page.getByRole("checkbox");
  const button = name => page.getByRole("button", { name, exact: true });
  const output = page.locator("output");
  const expected = text => [["content", text], ["reference", "<b>plain text</b>"]];
  async function submit(text) {
    await output.evaluate(el => { el.textContent = ""; });
    await button("Save").click();
    assert.deepEqual(JSON.parse(await output.textContent()), expected(text));
  }

  await toggle.waitFor();
  assert.equal(await page.locator("pre").first().textContent(), "<b>plain text</b>");
  assert.equal(await page.locator("pre b").count(), 0);
  assert.equal(await button("Review Markdown").count(), 1);
  await submit(source);
  await toggle.click();
  await button("Review Markdown").click();
  assert.equal(await toggle.isVisible(), false);
  assert.equal(await page.locator("pre").first().textContent(), changed);
  await submit(changed);
  await button("Back to editing").click();
  assert.equal(await toggle.isChecked(), true);
  await submit(changed);
  await toggle.click();
  await submit(source);

  await page.getByText("Draft 🧭", { exact: true }).click();
  await page.keyboard.press("End");
  await page.keyboard.type(" revised");
  const revised = source.replace("🧭", "🧭 revised");
  await button("Review Markdown").click();
  assert.equal(await page.locator("pre").first().textContent(), revised);
  await button("Back to editing").click();
  await submit(revised);
  // Compare encodings in memory. The body encoder, not the editor, may
  // normalize line breaks. Use LF input so that normalization is visible.
  const lf = revised.replaceAll("\r\n", "\n");
  const encoded = await page.evaluate(async (text) => {
    const data = new FormData();
    data.set("content", text);
    const decoded = await new Response(data).formData();
    const json = await Response.json({ content: data.get("content") }).json();
    return { before: data.get("content"), multipart: decoded.get("content"), json: json.content };
  }, lf);
  assert.notEqual(lf, revised);
  assert.deepEqual(encoded, { before: lf, multipart: revised, json: lf });
  assert.deepEqual(errors, []);
});
