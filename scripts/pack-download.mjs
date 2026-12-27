import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkReadmeLinks } from "./check-readme-links.mjs";

async function notices() {
  const { packages } = JSON.parse(await readFile("package-lock.json", "utf8"));
  const text = ["GoTipe example", await readFile("LICENSE-MIT", "utf8")];
  for (const pkg of ["@gotipe/core", "@gotipe/markdown", "rolldown"]) {
    const dir = "node_modules/" + pkg;
    const { name, version } = JSON.parse(await readFile(dir + "/package.json", "utf8"));
    assert.equal(name, pkg);
    assert.equal(version, packages[dir].version);
    text.push(name + " " + version, await readFile(dir + "/LICENSE", "utf8"));
  }
  for (const path of [
    "@gotipe/markdown/THIRD_PARTY_NOTICES.md",
    "@gotipe/markdown/licenses/named-entities-Python-LICENSE.txt",
    "rolldown/THIRD-PARTY-LICENSE",
  ]) text.push(path, await readFile("node_modules/" + path, "utf8"));
  return text.join("\n\n");
}

// CLI and browser module notices. The optional Open.html contains its own notices.
export async function packDownload(name, files, tests) {
  assert.match(name, /^[a-z0-9-]+$/);
  const tmp = await mkdtemp(join(tmpdir(), "gotipe-offline-"));
  try {
    files.set("NOTICES.txt", await notices());
    const paths = [];
    for (const [file, text] of files) {
      assert.match(file, /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+$/);
      const path = name + "/" + file;
      await mkdir(dirname(join(tmp, path)), { recursive: true });
      paths.push(path);
      await writeFile(join(tmp, path), text, { flag: "wx", mode: 0o644 });
      await utimes(join(tmp, path), 946684800, 946684800);
    }
    const filename = name + ".zip";
    execFileSync("zip", ["-Xq", filename, ...paths], {
      cwd: tmp, env: { PATH: process.env.PATH, TZ: "UTC", COPYFILE_DISABLE: "1" },
    });
    const zip = join(tmp, filename);
    const entries = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).trimEnd().split("\n");
    assert.deepEqual(entries, paths);
    const extracted = join(tmp, "verify");
    execFileSync("unzip", ["-q", zip, "-d", extracted]);
    const cwd = join(extracted, name);
    for (const [file, text] of files) assert.equal(await readFile(join(cwd, file), "utf8"), text);
    checkReadmeLinks(files.get("README.md"), files);
    // Run the same suite from the extracted download, outside the installed project.
    execFileSync(process.execPath, ["--test", ...tests], { cwd, stdio: "inherit" });
    const bytes = await readFile(zip);
    const sha = createHash("sha256").update(bytes).digest("hex");
    await writeFile("dist/" + filename, bytes, { flag: "wx" });
    await writeFile("dist/" + filename + ".sha256", sha + "  " + filename + "\n", { flag: "wx" });
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
