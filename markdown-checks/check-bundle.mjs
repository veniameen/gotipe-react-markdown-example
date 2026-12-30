// Run from the directory containing the ZIP and its unpacked source files.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// An optional argument selects a separate directory for the unpacked files.
const sourceDir = process.argv[2] ?? '.';

const archive = 'GoTipe-Markdown-checks.zip';
const root = 'GoTipe Markdown checks/';
const files = [
  'LICENSE-MIT',
  'README.md',
  'calibration-check/README.md',
  'calibration-check/calibration.md',
  'calibration-check/check.mjs',
  'calibration-check/expected.md',
  'gotipe-marked-table/README.md',
  'gotipe-marked-table/package-lock.json',
  'gotipe-marked-table/package.json',
  'gotipe-marked-table/update.mjs',
  'yarn/README.md',
  'yarn/one-byte.js',
];

function unzip(...args) {
  return execFileSync('unzip', args, { stdio: ['ignore', 'pipe', 'pipe'] });
}

try {
  const members = unzip('-Z1', archive).toString().replace(/\r?\n$/, '').split(/\r?\n/).sort();
  const expected = files.map(file => root + file).sort();
  if (members.length !== expected.length || members.some((name, i) => name !== expected[i])) {
    throw new Error('Unexpected, missing or duplicate ZIP entries');
  }
  for (const file of files) {
    const source = readFileSync(join(sourceDir, file));
    const packed = unzip('-p', archive, root + file);
    if (!packed.equals(source)) throw new Error(`Content mismatch in ${file}`);
  }
  console.log(`Verified ${files.length} files in ${archive} byte for byte.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
