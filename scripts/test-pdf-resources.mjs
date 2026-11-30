import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const pkg = JSON.parse(await readFile(new URL('../node_modules/pdfjs-dist/package.json', import.meta.url), 'utf8'));
const root = new URL(`../public/pdfjs/${pkg.version}/`, import.meta.url);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(hash(await readFile(new URL('pdf.worker.min.mjs', root))),
  hash(await readFile(new URL('../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url))),
  'The deployed worker must match the compatibility reader, not the modern worker');
for (const name of ['cmaps', 'standard_fonts', 'wasm']) {
  const files = await readdir(new URL(`${name}/`, root));
  assert.ok(files.length > 0, `${name} must be shipped for offline font/image decoding`);
  const source = await readdir(new URL(`../node_modules/pdfjs-dist/${name}/`, import.meta.url));
  assert.deepEqual(files.sort(), source.sort(), `${name} cannot omit reader resources`);
}
console.log(`PDF resources passed: matching versioned compatibility worker (${pkg.version}), CMaps, fonts and image decoders.`);
