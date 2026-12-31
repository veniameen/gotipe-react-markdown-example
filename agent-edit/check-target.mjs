import { constants, openSync, closeSync, fstatSync, readFileSync } from "node:fs";
import { checkTarget } from "./target.mjs";

function read(path) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.size > 1048576) throw new RangeError();
    const decoded = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(fd));
    if (decoded.includes("\0")) throw new TypeError();
    return decoded;
  } finally {
    closeSync(fd);
  }
}

function run(args) {
  const [file, proposal, line, returned] = args;
  if (![3, 4].includes(args.length) || !/^[1-9]\d*$/.test(line)) {
    console.error("Usage: node check-target.mjs original.md edit.json LINE [returned.md]");
    return 1;
  }
  let source, edit, copy;
  try {
    source = read(file);
    const raw = read(proposal).replace(/^\uFEFF/, "");
    edit = JSON.parse(raw);
    // JSON.parse keeps the last copy of a repeated key. The only supported
    // shape has exactly four string keys and four string values.
    if (raw.match(/"(?:[^"\\]|\\.)*"/g)?.length !== 8) throw new TypeError();
    if (returned !== undefined) copy = read(returned);
  } catch {
    console.error("Could not read the inputs. Use regular UTF-8 files up to 1 MiB and valid edit JSON.");
    return 1;
  }
  let result;
  try {
    result = checkTarget(source, edit, Number(line), copy);
  } catch (error) {
    if (!(error instanceof TypeError || error instanceof RangeError)) throw error;
    console.error("Check the edit format and line number. The file or edit may be unsupported.");
    return 1;
  }
  const where = result.line ? "line " + result.line : "no match";
  const heading = result.heading ? ", heading on line " + result.heading : "";
  if (result.reason) {
    console.log("REVIEW " + result.reason + " (" + where + heading + ").");
    return 2;
  }
  console.log("TARGET " + where + heading + "." +
    (returned === undefined ? " No returned file checked." : " Returned bytes match."));
  console.log("Review the wording and current revision before saving.");
  return 0;
}

process.exitCode = run(process.argv.slice(2));
