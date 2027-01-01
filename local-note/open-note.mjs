import { isUtf8 } from "node:buffer";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { constants, lstat, open, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";

const limit = 1024 * 1024;
const host = "127.0.0.1";
const editor = join(import.meta.dirname, "editor");

// Reject non-files before opening a pipe or device. Recheck the opened descriptor.
// Read one extra byte at most, even if a file grows after the first check.
async function regularFile(path, maxBytes) {
  const prior = await lstat(path);
  if (!prior.isFile() || prior.size > maxBytes) throw new Error("Invalid file");
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.dev !== prior.dev || stat.ino !== prior.ino || stat.size > maxBytes) {
      throw new Error("File changed");
    }
    const bytes = Buffer.alloc(stat.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset !== stat.size || (await file.stat()).ctimeMs !== stat.ctimeMs) {
      throw new Error("Incomplete read");
    }
    return bytes.subarray(0, offset);
  } finally {
    await file.close();
  }
}

async function snapshot(path) {
  if (extname(path).toLowerCase() !== ".md") throw new Error("Expected Markdown");
  const bytes = await regularFile(path, limit);
  if (!isUtf8(bytes) || bytes.includes(0)) throw new Error("Invalid text");
  return bytes.toString("base64");
}

// Resolve all paths before listening. The HTTP handler can only look up these bytes.
async function bundle(note) {
  const dir = join(editor, "assets");
  if (!(await lstat(editor)).isDirectory() || !(await lstat(dir)).isDirectory()) {
    throw new Error("Invalid editor folder");
  }
  const names = await readdir(dir);
  const html = (await regularFile(join(editor, "index.html"), limit)).toString("utf8");
  if (names.length !== 3 || html.split("</head>").length !== 2 ||
      html.includes("gotipe-local-note") || !html.includes('http-equiv="Content-Security-Policy"')) {
    throw new Error("Invalid editor build");
  }
  const files = new Map();
  for (const [pattern, type, dest, required] of [
    [/^index-[\w-]+\.js$/, "text/javascript", "script", true],
    [/^index-[\w-]+\.css$/, "text/css", "style", true],
    [/^ru-[\w-]+\.js$/, "text/javascript", "script", false],
  ]) {
    const name = names.find((entry) => pattern.test(entry));
    if (!name || (required && !html.includes('"./assets/' + name + '"'))) {
      throw new Error("Missing editor asset");
    }
    const data = await regularFile(join(dir, name), 8 * limit);
    if (!data.length) throw new Error("Empty editor asset");
    files.set("assets/" + name, { type, dest, data, required });
  }
  const tag = '<meta name="gotipe-local-note" content="' + note + '">';
  const data = Buffer.from(html.replace("</head>", tag + "</head>"));
  files.set("", { type: "text/html", dest: "document", data, required: true });
  return files;
}

function allowed(request, authority, file) {
  const headers = request.headers;
  if (request.method !== "GET" || headers.host !== authority ||
      request.headersDistinct.host?.length !== 1 || "referer" in headers ||
      "purpose" in headers || "sec-purpose" in headers ||
      "transfer-encoding" in headers || "content-length" in headers ||
      headers["sec-fetch-dest"] !== file.dest) return false;
  if (file.dest === "document") {
    return headers["sec-fetch-site"] === "none" && headers["sec-fetch-mode"] === "navigate" &&
      !("origin" in headers);
  }
  return headers["sec-fetch-site"] === "same-origin" &&
    ["cors", "no-cors"].includes(headers["sec-fetch-mode"]) &&
    (!("origin" in headers) || headers.origin === "http://" + authority);
}

export async function openNote(path, lifetime = 60_000) {
  if (!Number.isInteger(lifetime) || lifetime < 1 || lifetime > 60_000) throw new Error("Invalid timeout");
  const files = await bundle(await snapshot(path));
  const prefix = "/" + randomBytes(24).toString("base64url") + "/";
  const required = new Set([...files.keys()].filter((name) => files.get(name).required));
  const { promise: done, resolve } = Promise.withResolvers();
  let deadline;
  let grace;
  let authority;
  const server = createServer((request, response) => {
    response.setHeader("Connection", "close");
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    response.setHeader("Cross-Origin-Opener-Policy", "same-origin");

    const name = request.url.startsWith(prefix) ? request.url.slice(prefix.length) : null;
    const file = files.get(name);
    if (!file || (name && files.has("")) || !allowed(request, authority, file)) {
      response.writeHead(404).end();
      return;
    }
    files.delete(name);
    response.once("finish", () => {
      required.delete(name);
      // The English editor does not need the optional Russian locale chunk.
      if (!required.size && !grace) grace = setTimeout(() => stop(true), 300);
    });
    response.writeHead(200, {
      "Content-Type": file.type + "; charset=utf-8",
      "Content-Length": file.data.length,
    }).end(file.data);
  });
  function stop(complete) {
    clearTimeout(deadline);
    clearTimeout(grace);
    files.clear();
    server.close(() => resolve(complete));
    server.closeAllConnections();
  }
  server.on("clientError", (_error, socket) => socket.destroy());
  server.listen(0, host);
  await once(server, "listening");
  authority = host + ":" + server.address().port;
  deadline = setTimeout(() => stop(!required.size), lifetime);
  return { url: "http://" + authority + prefix, done };
}

// import.meta.main first appeared in Node 24.2.
if (import.meta.main ?? (process.argv[1] === import.meta.filename)) {
  if (process.argv.length !== 4 || process.argv[2] !== "--") {
    console.error("Usage: node open-note.mjs -- PATH.md");
    process.exitCode = 1;
  } else {
    try {
      const { url, done } = await openNote(process.argv[3]);
      console.log(url);
      if (!(await done)) {
        console.error("The local link expired. Run the command again.");
        process.exitCode = 1;
      }
    } catch {
      console.error("Use a regular UTF-8 .md file up to 1 MiB without NUL bytes and an intact editor folder.");
      process.exitCode = 1;
    }
  }
}
