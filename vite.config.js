import { bufferPreparationHook } from "./scripts/rendererBufferPreparation.mjs";
import { heroSizes, posterSrcSet } from "./src/home/heroImages.js";
import { defineConfig } from "vite";
import { readdirSync, readFileSync, unlinkSync } from "node:fs";
import { basename, dirname, join } from "node:path";
const releaseNotices = {
  "LICENSE.txt": "LICENSE",
  "NOTICE.txt": "docs/legal/NOTICE",
  "THIRD_PARTY_NOTICES.txt": "docs/legal/THIRD_PARTY_NOTICES.md",
  "MEDIABUNNY-MPL-2.0.txt": "docs/legal/MEDIABUNNY-MPL-2.0.txt",
};
const noticeText = (file) =>
  readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
export default defineConfig({
  base: "./",
  // Retain license notices once per chunk, even for dozens of Lucide icons.
  esbuild: { legalComments: "eof" },
  // Dynamic reference modules need only their default JSON object.
  json: { namedExports: false },
  // Historical QA pages are not application dependency entries.
  optimizeDeps: { entries: ["index.html"] },
  plugins: [
    bufferPreparationHook(),
    // These module workers have no dynamic imports. Build them in the
    // application's graph so they can reuse the already downloaded Three
    // and BVH modules without bringing DOM preload code into a worker.
    {
      name: "shared-scene-workers",
      apply: "build",
      enforce: "pre",
      transform(code, id) {
        if (!/\/src\/scene\/(cellLoader|picking)\.js$/.test(id)) return;
        return code.replace(
          /new URL\("(\.\/(?:cell|picking)\.worker\.js)", import\.meta\.url\)/,
          (_, file) => {
            const ref = this.emitFile({
              type: "chunk",
              id: join(dirname(id), file),
            });
            return `import.meta.ROLLUP_FILE_URL_${ref}`;
          },
        );
      },
    },
    {
      name: "first-specimen",
      // Discover the cover while the JS modules are in flight. Atlas and
      // shared scene URLs must never pay for an unused homepage cover.
      transformIndexHtml() {
        const poster = "./home/models/cell.webp";
        // After the stylesheet, before the first React render. Keep the
        // initial bandwidth available for the interactive controls.
        return [
          {
            tag: "script",
            injectTo: "head",
            children: `if (["", "#", "#/"].includes(location.hash)) {
            const link = document.createElement("link");
            if ("imageSrcset" in link) {
              link.rel = "preload";
              link.as = "image";
              link.fetchPriority = "high";
              link.imageSizes = ${JSON.stringify(heroSizes)};
              link.imageSrcset = ${JSON.stringify(posterSrcSet(poster))};
              document.head.append(link);
            }
          }`,
          },
        ];
      },
    },
    {
      name: "release-files",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const name = (req.url ?? "").split("?")[0].slice(1);
          if (!Object.hasOwn(releaseNotices, name)) return next();
          const file = releaseNotices[name];
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          res.end(noticeText(file));
        });
      },
      generateBundle() {
        for (const [fileName, file] of Object.entries(releaseNotices)) {
          this.emitFile({ type: "asset", fileName, source: noticeText(file) });
        }
      },
      writeBundle({ dir }) {
        // Vite also copies Finder metadata when publishing public/ from a Mac.
        for (const file of readdirSync(dir, { recursive: true })) {
          if (basename(file) === ".DS_Store") unlinkSync(join(dir, file));
        }
      },
    },
  ],
  // Match the main bundle so the worker and the fallback can use one
  // content-addressed copy of each dynamically imported coordinate table.
  worker: {
    format: "es",
    rollupOptions: { output: { generatedCode: { constBindings: true } } },
  },
  build: {
    target: ["es2020", "edge91", "firefox78", "chrome91", "safari14"],
    rollupOptions: {
      output: {
        // The process picker references every lazy URL twice (preload and
        // import). Keep that directory compact while retaining content hashes.
        chunkFileNames({ facadeModuleId }) {
          return /\/src\/processes\/.*Process\.js$/.test(facadeModuleId)
            ? "assets/p-[hash].js"
            : "assets/[name]-[hash].js";
        },
        manualChunks(id) {
          // Keep the worker's synchronous construction path in one fetch.
          if (id.endsWith("/src/scene/buildCell.js")) return "cell-model";
          if (
            id.includes("/node_modules/three-mesh-bvh/") ||
            id.endsWith("/src/scene/cellTransfer.js")
          )
            return "scene-geometry";
          if (
            id.endsWith("/src/scrollLock.js") ||
            /\/lucide-react\/dist\/esm\/icons\/arrow-(left|up-right)\.js$/.test(
              id,
            )
          )
            return "scene-controls";
          if (id.endsWith("/lucide-react/dist/esm/createLucideIcon.js"))
            return "react";
          if (id.includes("/node_modules/three/build/three.core.js"))
            return "three-core";
          if (id.includes("/node_modules/three/")) return "three-renderer";
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id))
            return "react";
        },
      },
    },
  },
});
