// Run with Node 22+, npm ci, Playwright and Chromium installed.
// CHROME_BIN and PLAYWRIGHT_MODULE optionally select local installations.
// node scripts/atlas-structures/generate.cjs [--out DIR] [--ids dna,actin] [--report FILE]
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseArgs } = require("node:util");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { values } = parseArgs({
  options: {
    out: { type: "string" },
    ids: { type: "string" },
    report: { type: "string" },
  },
});
const repo = path.resolve(__dirname, "../..");
const out = path.resolve(
  values.out || path.join(repo, "public/atlas/structures"),
);

async function main() {
  const { createServer } = await import("vite");
  const { children } = await import("../../src/hierarchy.js");
  const { rootIds } = await import("../../src/catalog/cellTypes.js");
  const paths = new Map();
  function visit(parts) {
    const id = parts.at(-1);
    if (parts.length > 1) {
      if (!paths.has(id)) paths.set(id, []);
      paths.get(id).push(parts.join("/"));
    }
    for (const child of children[id] || []) visit([...parts, child]);
  }
  for (const root of rootIds) visit([root]);
  const { structurePosterId } = await import("../../src/home/heroImages.js");
  const requested = values.ids ? values.ids.split(",") : [...paths.keys()];
  // Custom output directories can still inspect each route independently.
  const ids = values.out
    ? requested
    : [...new Set(requested.map(structurePosterId))];
  for (const id of ids) {
    if (!paths.has(id)) throw new Error("Unknown structure: " + id);
  }
  fs.mkdirSync(out, { recursive: true });
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "bioscape-atlas-"));
  let server, browser;
  try {
    server = await createServer({
      root: repo,
      cacheDir,
      logLevel: "error",
      server: {
        host: "127.0.0.1",
        port: 51833,
        strictPort: true,
        hmr: false,
        watch: null,
      },
    });
    await server.listen();
    browser = await chromium.launch({
      executablePath: process.env.CHROME_BIN,
      args: ["--enable-unsafe-swiftshader", "--disable-background-networking"],
    });
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.on("pageerror", (error) => console.error(error.message.slice(0, 250)));
    await page.route("**/__atlas", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><style>
      main,.model-canvas{position:relative;width:640px;height:480px}
      .model-canvas>*:not(canvas,.webgl-error){display:none}
      </style><main></main>`,
      }),
    );
    await page.goto(new URL("/__atlas", server.resolvedUrls.local[0]).href);
    await page.evaluate(async () => {
      window.atlas = await import("/scripts/atlas-structures/capture.js");
    });
    const report = {};
    for (const [i, id] of ids.entries()) {
      const routes = paths.get(id);
      const { data, ...metadata } = await page.evaluate(
        ([id, route]) => window.atlas.capture(id, route),
        [id, routes[0]],
      );
      const bytes = Buffer.from(data, "base64");
      fs.writeFileSync(path.join(out, id + ".webp"), bytes);
      report[id] = { ...metadata, routes, bytes: bytes.length };
      if (values.report)
        fs.writeFileSync(values.report, JSON.stringify(report, null, 2) + "\n");
      console.log(`${i + 1}/${ids.length} ${id} ${bytes.length} B`);
    }
    await page.evaluate(() => window.atlas.dispose());
  } finally {
    await browser?.close();
    await server?.close();
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
