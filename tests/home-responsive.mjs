import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { build } from "esbuild";
import config from "../vite.config.js";
import { chapters } from "../src/home/topics.js";
import {
  chapterSizes,
  heroSizes,
  posterSrcSet,
} from "../src/home/heroImages.js";

const publicDir = new URL("../public/", import.meta.url);
const originals = new Set([
  ...(await readdir(new URL("home/models/", publicDir)))
    .filter((file) => file.endsWith(".webp"))
    .map((file) => "home/models/" + file),
  ...chapters.map((chapter) => chapter.image),
  "atlas/structures/bilayer.webp",
  "atlas/structures/cytoplasm.webp",
  "atlas/structures/nucleus.webp",
]);
const generated = new Set();
async function poster(path) {
  const bytes = await readFile(new URL(path, publicDir));
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF", path);
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, path);
  assert.equal(bytes.toString("ascii", 8, 16), "WEBPVP8X", path);
  assert.ok(bytes[20] & 0x10, path + " must preserve transparency");
  return {
    width: bytes.readUIntLE(24, 3) + 1,
    height: bytes.readUIntLE(27, 3) + 1,
    size: bytes.length,
  };
}

for (const path of originals) {
  const source = await poster(path);
  const candidates = posterSrcSet(path).split(", ");
  assert.ok(candidates.length > 1, path);
  assert.equal(candidates.pop(), path + " " + source.width + "w");
  let previous = 0;
  for (const candidate of candidates) {
    const [url, width] = candidate.split(" ");
    assert.match(url, /^home\/responsive\/[\w-]+\.webp$/);
    const image = await poster(url);
    assert.equal(width, image.width + "w", url);
    assert.ok(image.width > previous && image.width < source.width, url);
    assert.equal(image.width * source.height, image.height * source.width, url);
    assert.ok(image.size < source.size, url + " must save bytes");
    assert.ok(!generated.has(url), url + " must be unique");
    generated.add(url);
    previous = image.width;
  }
  for (const base of [
    "./",
    "/",
    "/bioscape/",
    "https://example.org/bioscape/",
  ]) {
    const urls = posterSrcSet(base + path).split(", ");
    assert.deepEqual(
      urls,
      posterSrcSet(path)
        .split(", ")
        .map((url) => base + url),
    );
  }
}
assert.deepEqual(
  generated,
  new Set(
    (await readdir(new URL("home/responsive/", publicDir)))
      .filter((file) => file.endsWith(".webp"))
      .map((file) => "home/responsive/" + file),
  ),
);
assert.equal(chapterSizes("home/models/cell.webp"), heroSizes);
assert.equal(posterSrcSet("atlas/structures/dna.webp"), undefined);
assert.equal(
  posterSrcSet("process-thumbnails/rendered/mitosis.webp"),
  undefined,
);

// Use the emitted inline script so preload and <img> cannot drift apart.
const [preload] = config.plugins
  .find((plugin) => plugin.name === "first-specimen")
  .transformIndexHtml();
function initialRequests(hash, responsive = true) {
  const requests = [];
  runInNewContext(preload.children, {
    location: { hash },
    document: {
      createElement: () => (responsive ? { imageSrcset: "" } : {}),
      head: { append: (link) => requests.push(link) },
    },
  });
  return requests;
}
for (const hash of ["", "#", "#/"]) {
  const requests = initialRequests(hash);
  assert.equal(requests.length, 1);
  const [link] = requests;
  assert.equal(link.rel, "preload");
  assert.equal(link.as, "image");
  assert.equal(link.imageSizes, heroSizes);
  assert.equal(link.imageSrcset, posterSrcSet("./home/models/cell.webp"));
  assert.deepEqual(initialRequests(hash, false), []);
}
for (const hash of [
  "#/atlas?lang=en",
  "#/cell",
  "#/plant?view=process",
  "#/neuron/myelin",
]) {
  assert.deepEqual(initialRequests(hash), []);
}

// Simulate the browser notifications without relying on a particular network
// or browser lazy-loading threshold. The image remains mounted between steps.
const bundle = await build({
  entryPoints: [
    fileURLToPath(new URL("../src/home/CatalogImage.jsx", import.meta.url)),
  ],
  bundle: true,
  write: false,
  format: "cjs",
  external: ["react"],
});
const host = new EventTarget();
const connection = { saveData: false };
const component = { exports: {} };
let observer, image, cleanup;
runInNewContext(bundle.outputFiles[0].text, {
  module: component,
  window: host,
  navigator: { connection },
  AbortController,
  require(name) {
    assert.equal(name, "react");
    return {
      useRef: () => ({ current: image }),
      useEffect: (effect) => (cleanup = effect()),
      createElement: () => null,
    };
  },
  IntersectionObserver: class {
    constructor(callback, options) {
      observer = this;
      this.margin = options.rootMargin;
      this.notify = (target, isIntersecting) =>
        callback([{ target, isIntersecting }], this);
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  },
});
for (const saveData of [false, true]) {
  connection.saveData = saveData;
  const src = "./home/models/plant.webp";
  image = { dataset: { src }, sizes: heroSizes, getAttribute: () => null };
  component.exports.default({ src });
  const initial = observer;
  assert.equal(initial.margin, "0px");
  initial.notify(image, false);
  assert.equal(image.src, undefined);
  host.dispatchEvent(new Event(saveData ? "touchmove" : "scroll"));
  assert.equal(observer.margin, saveData ? "48px 0px" : "240px 0px");
  initial.notify(image, true);
  assert.equal(image.src, undefined, "ignore stale intersection reports");
  observer.notify(image, true);
  assert.equal(image.srcset, posterSrcSet(src));
  assert.equal(image.src, src);
  cleanup();
  const last = observer;
  host.dispatchEvent(new Event("wheel"));
  assert.equal(observer, last, "release the scroll listeners");
}
console.log(
  "Verified",
  generated.size,
  "responsive WebP previews for",
  originals.size,
  "sources",
);
