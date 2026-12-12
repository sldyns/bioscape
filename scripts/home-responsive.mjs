// Offline only. Install sharp@0.35.6 separately, e.g. with
// npm install --prefix /tmp/bioscape-images sharp@0.35.6
// NODE_PATH=/tmp/bioscape-images/node_modules node scripts/home-responsive.mjs
import { format } from "prettier";
import { createRequire } from "node:module";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chapters } from "../src/home/topics.js";

const sharp = createRequire(import.meta.url)("sharp");
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const target = publicDir + "home/responsive/";
await mkdir(target, { recursive: true });
const sources = new Set([
  ...(await readdir(publicDir + "home/models"))
    .filter((file) => file.endsWith(".webp"))
    .sort()
    .map((file) => "home/models/" + file),
  ...chapters.map((chapter) => chapter.image),
]);
const sizes = {};
for (const source of sources) {
  const original = sharp(publicDir + source);
  const { width, hasAlpha } = await original.metadata();
  const { size: originalBytes } = await stat(publicDir + source);
  if (!hasAlpha) throw new Error("Missing transparency in " + source);
  const widths = [];
  for (const w of [160, 224, 288, 384, 480, 640, 800, 1000]) {
    if (w >= width) break;
    // Always resample the full original. In particular, avoid WebP's decoder
    // downsampling, which loses the fine ridges in the membrane illustrations.
    const bytes = await original
      .clone()
      .resize({
        width: w,
        kernel: sharp.kernel.lanczos3,
        fastShrinkOnLoad: false,
      })
      .webp({ quality: 90, alphaQuality: 100, effort: 5, smartSubsample: true })
      .toBuffer();
    if (bytes.length >= originalBytes * 0.9) break;
    await writeFile(
      target +
        source
          .split("/")
          .pop()
          .replace(".webp", "-" + w + ".webp"),
      bytes,
    );
    widths.push(w);
  }
  sizes[source] = [...widths, width];
}
await writeFile(
  new URL("../src/home/heroWidths.json", import.meta.url),
  await format(JSON.stringify(sizes), { parser: "json" }),
);
