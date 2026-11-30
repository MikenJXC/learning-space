import { copyFile, cp, mkdir, readFile } from "node:fs/promises";

// Serve the worker as an untransformed static asset. Some dev loaders inject
// browser-only code into JS modules, which cannot run in a worker context.
await mkdir(new URL("../public/", import.meta.url), {recursive: true});
await copyFile(
  new URL("../node_modules/pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
  new URL("../public/pdf.worker.min.mjs", import.meta.url),
);
// Versioned paths keep a previously cached worker from being paired with a
// different reader version. Legacy includes the missing-browser-API shims.
const { version } = JSON.parse(await readFile(new URL("../node_modules/pdfjs-dist/package.json", import.meta.url), "utf8"));
const root = new URL(`../public/pdfjs/${version}/`, import.meta.url);
await mkdir(root, {recursive: true});
await copyFile(new URL("../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), new URL("pdf.worker.min.mjs", root));
for (const name of ["cmaps", "standard_fonts", "wasm"]) {
  await cp(new URL(`../node_modules/pdfjs-dist/${name}/`, import.meta.url), new URL(`${name}/`, root), {recursive: true});
}
