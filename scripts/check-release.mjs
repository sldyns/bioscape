import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { processCatalog } from "../src/processes/catalog.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = path.resolve(root, process.env.BIOSCAPE_RELEASE_DIST || "dist");
// Bundle metadata in memory because its shared source uses Vite-style imports.
const homepageMetadata = await build({
  stdin: {
    contents:
      "export { homeModels } from './src/home/catalog.js'; export { directory } from './src/home/directory.js';",
    resolveDir: root,
  },
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
  logLevel: "silent",
});
const { homeModels, directory } = await import(
  `data:text/javascript;base64,${Buffer.from(homepageMetadata.outputFiles[0].contents).toString("base64")}`
);
const homeModelsManifest = JSON.parse(
  fs.readFileSync(
    path.join(root, "docs/qa/homepage/model-capture-manifest.json"),
    "utf8",
  ),
);
assert(homeModels.length > 0, "Homepage model catalog must not be empty");
assert.deepEqual(
  homeModelsManifest.map(({ id }) => id).sort(),
  homeModels.map(({ id }) => id).sort(),
  "Homepage model captures must cover every catalog model exactly once",
);
function checkHomeAsset(entry, asset) {
  assert(
    Number.isSafeInteger(entry.bytes) && entry.bytes > 0,
    `Invalid size: ${asset}`,
  );
  assert.match(entry.sha256, /^[a-f0-9]{64}$/, `Invalid SHA-256: ${asset}`);
  const bytes = fs.readFileSync(path.join(dist, asset));
  assert.equal(
    bytes.length,
    entry.bytes,
    `Homepage asset size mismatch: ${asset}`,
  );
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    entry.sha256,
    `Homepage asset hash mismatch: ${asset}`,
  );
}
for (const entry of homeModelsManifest) {
  const asset = homeModels.find(({ id }) => id === entry.id).image;
  assert.equal(asset, `home/models/${entry.id}.webp`);
  checkHomeAsset(entry, asset);
}
for (const topic of directory) {
  for (const entry of topic.items) {
    if (entry.kind !== "structure") continue;
    const file = entry.images[0];
    assert(
      fs
        .readFileSync(path.join(root, "public", file))
        .equals(fs.readFileSync(path.join(dist, file))),
      "Missing or changed structure preview: " + file,
    );
  }
}
const homeMotionManifest = JSON.parse(
  fs.readFileSync(
    path.join(root, "docs/qa/homepage/process-motion-manifest.json"),
    "utf8",
  ),
);
assert.deepEqual(
  homeMotionManifest.map(({ id }) => id).sort(),
  ["mitosis", "photosynthesis", "transcription"],
  "Homepage motion captures must cover the three delivered previews exactly once",
);
for (const entry of homeMotionManifest) {
  assert(
    Object.hasOwn(processCatalog, entry.id),
    `Unknown homepage process: ${entry.id}`,
  );
  assert.equal(entry.path, `/home/processes/${entry.id}.webm`);
  checkHomeAsset(entry, entry.path.slice(1));
}
for (const [built, source] of Object.entries({
  "LICENSE.txt": "LICENSE",
  "NOTICE.txt": "docs/legal/NOTICE",
  "THIRD_PARTY_NOTICES.txt": "docs/legal/THIRD_PARTY_NOTICES.md",
  "MEDIABUNNY-MPL-2.0.txt": "docs/legal/MEDIABUNNY-MPL-2.0.txt",
})) {
  assert.equal(
    fs.readFileSync(path.join(dist, built), "utf8"),
    fs.readFileSync(path.join(root, source), "utf8"),
    `${built} must accompany the build without alteration`,
  );
}
assert(fs.existsSync(path.join(dist, "index.html")), "Run npm run build first");
// Each localized README and film page must ship the matching final edition.
const films = JSON.parse(
  fs.readFileSync(path.join(root, "docs/media/films.json"), "utf8"),
);
assert.deepEqual(films.map((film) => film.language).sort(), ["en", "zh"]);
for (const film of films) {
  const bytes = fs.readFileSync(
    path.join(dist, film.file.replace(/^public\//, "")),
  );
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    film.sha256,
    `Film manifest mismatch: ${film.language}`,
  );
  const readme = fs.readFileSync(
    path.join(root, film.language === "en" ? "README.md" : "README.zh-CN.md"),
    "utf8",
  );
  assert(
    readme.includes(`\n${film.attachment}\n`),
    `Missing native video: ${film.language}`,
  );
  assert(readme.includes(`docs/media/${film.language}/structures.jpg`));
  assert(readme.includes(`docs/media/${film.language}/transcription.jpg`));
  for (const asset of [
    `media/cover-${film.language}.jpg`,
    `media/film.${film.language}.vtt`,
  ])
    assert(
      fs.statSync(path.join(dist, asset)).size > 0,
      `Missing film asset: ${asset}`,
    );
}
const previews = JSON.parse(
  fs.readFileSync(path.join(root, "docs/process-rendered-previews.json")),
);
assert.equal(new Set(previews.map((entry) => entry.id)).size, previews.length);
for (const entry of Object.values(processCatalog)) {
  assert(
    previews.some((preview) => preview.id === entry.id),
    `Missing preview record: ${entry.id}`,
  );
  for (const asset of [entry.thumbnail, entry.renderedThumbnail]) {
    const file = path.join(dist, asset.replace(/^\//, ""));
    assert(
      fs.existsSync(file) && fs.statSync(file).size > 0,
      `Missing built asset: ${asset}`,
    );
  }
}
const files = fs
  .readdirSync(dist, { recursive: true })
  .filter((name) => fs.statSync(path.join(dist, name)).isFile());
// A worker URL missed by the shared build would silently produce another
// self-contained copy of Three. Check the actual imports in the release.
for (const prefix of ["three-core-", "scene-geometry-"]) {
  const chunks = files.filter(
    (file) => path.basename(file).startsWith(prefix) && file.endsWith(".js"),
  );
  assert.equal(chunks.length, 1, `Expected a single shared ${prefix} module`);
  for (const worker of ["cell", "picking"]) {
    const entries = files.filter(
      (file) =>
        path.basename(file).startsWith(worker + ".worker-") &&
        file.endsWith(".js"),
    );
    assert.equal(entries.length, 1, `Expected one ${worker} worker`);
    const code = fs.readFileSync(path.join(dist, entries[0]), "utf8");
    assert(
      code.includes("./" + path.basename(chunks[0])),
      `${worker} must reuse ${prefix}`,
    );
  }
}
// The worker and the main-thread fallback must share the same coordinates.
// Compare the exported table too, so stripping named exports cannot lose data.
const coordinates = path.join(root, "src/scene/data");
for (const file of fs.readdirSync(coordinates)) {
  if (!/^(?:ribosome|nucleosome)-.*\.json$/.test(file)) continue;
  const prefix = path.basename(file, ".json") + "-";
  const chunks = files.filter(
    (name) => path.basename(name).startsWith(prefix) && name.endsWith(".js"),
  );
  assert.equal(chunks.length, 1, `Expected one coordinate module for ${file}`);
  const { default: table } = await import(
    pathToFileURL(path.join(dist, chunks[0])).href
  );
  assert(
    isDeepStrictEqual(
      table,
      JSON.parse(fs.readFileSync(path.join(coordinates, file), "utf8")),
    ),
    `Changed coordinates in ${file}`,
  );
}
for (const name of files) {
  assert(!/^scripts[/\\]/.test(name), `Development studio in build: ${name}`);
  assert(
    !/(?:^|[/\\])(?:\.DS_Store|\.env(?:\..*)?|.*\.(?:test|smoke)\.[cm]?js|process-preview\.html)$/.test(
      name,
    ),
    `Development file in build: ${name}`,
  );
  if (/\.(?:html|css)$/.test(name)) {
    const content = fs.readFileSync(path.join(dist, name), "utf8");
    assert(
      !/(?:["'=])\/(?:assets|process-thumbnails|home)\//.test(content),
      `Root-only asset path in ${name}`,
    );
  }
}
console.log(
  `Release assets: ${Object.keys(processCatalog).length} processes, ${homeModelsManifest.length} homepage models, ${homeMotionManifest.length} homepage motion previews, ${files.length} built files; subdirectory paths and development-file exclusions PASS`,
);
