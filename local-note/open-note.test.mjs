import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const script = "assets/index-E7_3-a.js";
const style = "assets/index-frame.css";
const locale = "assets/ru-x_Y.js";
const html = `<!doctype html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'">
<script type="module" src="./${script}"></script>
<link rel="stylesheet" href="./${style}"></head><body></body>`;
const nav = { "Sec-Fetch-Site": "none", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document" };
const js = { "Sec-Fetch-Site": "same-origin", "Sec-Fetch-Mode": "cors", "Sec-Fetch-Dest": "script" };
const css = { ...js, "Sec-Fetch-Dest": "style" };
const text = Buffer.from("\uFEFF# private document\r\n- [ ] Проект 🪴\r\n</head><script>1</script>\r\n");

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "gotipe-note-"));
  t.after(() => rm(root, { force: true, recursive: true }));
  const cli = join(root, "open-note.mjs");
  const dir = join(root, "editor");
  const note = join(root, "private note #🧩.MD");
  await copyFile(new URL("./open-note.mjs", import.meta.url), cli);
  await mkdir(join(dir, "assets"), { recursive: true });
  for (const asset of [script, style, locale]) await writeFile(join(dir, asset), asset);
  await writeFile(join(dir, "index.html"), html);
  await writeFile(join(dir, "licenses.txt"), "not an asset");
  await writeFile(note, text);
  const { openNote } = await import(pathToFileURL(cli));
  return { cli, root, note, dir, openNote };
}

function visit(url, headers, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = request(url, { method, headers, agent: false }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("error", reject);
      res.on("end", () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString(),
      }));
    });
    req.on("error", reject);
    req.setTimeout(3000, () => req.destroy(new Error("Timed out")));
    req.end();
  });
}

function checkDocument(res, bytes) {
  assert.equal(res.status, 200);
  assert.equal(res.headers["cache-control"], "no-store");
  assert.equal(res.headers["referrer-policy"], "no-referrer");
  assert.equal(res.headers["x-frame-options"], "DENY");
  assert.equal(res.headers["cross-origin-resource-policy"], "same-origin");
  assert.equal(res.headers["access-control-allow-origin"], undefined);
  const meta = `<meta name="gotipe-local-note" content="${bytes.toString("base64")}">`;
  assert.equal(res.body, html.replace("</head>", meta + "</head>"));
}

test("the CLI prints just the local URL and finishes without a locale request", async (t) => {
  const { root, cli, note } = await fixture(t);
  const child = spawn(process.execPath, [cli, "--", note], { cwd: join(root, "editor") });
  t.after(() => { if (child.exitCode === null) child.kill(); });
  const closed = once(child, "close");
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  await once(child.stdout, "data");
  assert.match(stdout, /^http:\/\/127\.0\.0\.1:\d+\/[\w-]{32}\/\n$/);
  const url = stdout.trim();
  checkDocument(await visit(url, nav), text);
  assert.equal((await visit(url + script, { ...js, Origin: new URL(url).origin })).body, script);
  assert.equal((await visit(url + style, css)).body, style);
  assert.deepEqual(await closed, [0, null]);
  assert.equal(stdout, url + "\n");
  assert.equal(stderr, "");
  await assert.rejects(visit(url, nav), { code: "ECONNREFUSED" });
});

test("only one direct browser navigation can claim the document", async (t) => {
  const { openNote, note } = await fixture(t);
  const { url, done } = await openNote(note, 5000);
  const foreign = "https://example.invalid";
  const rejected = [
    [url, {}], [url, nav, "HEAD"], [url, nav, "POST"], [url, nav, "OPTIONS"],
    [url, { ...nav, Host: "example.invalid" }], [url, { ...nav, Referer: foreign }],
    [url, { ...nav, Origin: foreign }], [url, { ...nav, "Sec-Fetch-Site": "same-site" }],
    [url, { ...nav, "Sec-Fetch-Site": "cross-site" }], [url, { ...nav, "Sec-Fetch-Mode": "cors" }],
    [url, { ...nav, "Sec-Fetch-Dest": "iframe" }], [url, { ...nav, "Sec-Purpose": "prefetch" }],
    [new URL("/", url), nav], [url + "?file=other.md", nav], [url + "index.html", nav],
    [url + script, js], [url + "licenses.txt", nav], [url + "assets/open-note.mjs", js],
  ];
  for (const args of rejected) {
    const res = await visit(...args);
    assert.equal(res.status, 404);
    assert.equal(res.body, "");
  }
  const both = await Promise.all([visit(url, nav), visit(url, nav)]);
  assert.deepEqual(both.map((res) => res.status).sort(), [200, 404]);
  checkDocument(both.find((res) => res.status === 200), text);
  for (const headers of [nav, css, { ...js, Origin: foreign }, { ...js, "Sec-Fetch-Site": "cross-site" }]) {
    assert.equal((await visit(url + script, headers)).status, 404);
  }
  assert.equal((await visit(url + locale, js)).body, locale);
  assert.equal((await visit(url + locale, js)).status, 404);
  assert.equal((await visit(url + style, css)).body, style);
  assert.equal((await visit(url + script, js)).body, script);
  assert.equal(await done, true);
});

test("accepts empty input and exactly 1 MiB, serving the snapshot taken at launch", async (t) => {
  const { openNote, note, dir } = await fixture(t);
  for (const bytes of [Buffer.alloc(0), Buffer.alloc(1024 * 1024, 97)]) {
    await writeFile(note, bytes);
    await writeFile(join(dir, script), script);
    const { url, done } = await openNote(note, 5000);
    await writeFile(note, "changed");
    await writeFile(join(dir, script), "changed");
    checkDocument(await visit(url, nav), bytes);
    assert.equal((await visit(url + script, js)).body, script);
    assert.equal((await visit(url + style, css)).body, style);
    assert.equal(await done, true);
  }
});

test("disallows non-Markdown, non-regular, missing, oversized or malformed files", async (t) => {
  const { note, openNote, root, cli } = await fixture(t);
  const link = join(root, "alias.md");
  await symlink(note, link);
  const folder = join(root, "folder.md");
  await mkdir(folder);
  const other = join(root, "private.txt");
  await writeFile(other, "secret");
  for (const file of [folder, other, link, join(root, "missing.md")]) await assert.rejects(openNote(file, 100));
  for (const bad of [Buffer.from([0xc3]), Buffer.alloc(1024 * 1024 + 1, 97), "secret\0text"]) {
    await writeFile(note, bad);
    await assert.rejects(openNote(note, 100));
  }
  for (const args of [[note], ["--", note, "extra"], ["--", note]]) {
    const result = spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", timeout: 5000 });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.doesNotMatch(result.stderr, /secret|private|127\.0\.0\.1|gotipe-note-/);
  }
});

test("rejects unexpected assets and symlinks before binding", async (t) => {
  const { dir, note, openNote } = await fixture(t);
  const extra = join(dir, "assets", "extra.js");
  await writeFile(extra, "x");
  await assert.rejects(openNote(note, 100));
  await rm(extra);
  await rm(join(dir, script));
  await symlink(note, join(dir, script));
  await assert.rejects(openNote(note, 100));
});

test("unused local URLs expire, including a partially loaded page", async (t) => {
  const { openNote, note } = await fixture(t);
  const first = await openNote(note, 500);
  const second = await openNote(note, 500);
  assert.notEqual(new URL(first.url).pathname, new URL(second.url).pathname);
  await visit(second.url, nav);
  assert.deepEqual(await Promise.all([first.done, second.done]), [false, false]);
  await assert.rejects(visit(second.url, nav), { code: "ECONNREFUSED" });
});
