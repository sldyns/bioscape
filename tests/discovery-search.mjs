import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import {
  indexSearchText,
  matchesSearch,
  searchAliases,
} from "../src/catalog/search.js";
import { searchComparisonEntries as structures } from "../src/compare/catalog.js";
import { searchStructurePaths } from "../src/catalog/structureSearch.js";
import { homeProcesses } from "../src/home/catalog.js";
import { searchProcess } from "../src/home/search.js";

const sample = indexSearchText(
  "DNA 复制叉",
  "合成 ATP",
  "C₄ Kalanchoë",
  "Ca²⁺ Cl⁻ A→B water carrier internal",
);
for (const query of [
  "  ",
  "dna复制",
  "合成ATP",
  "C4 DNA",
  "KALANCHOE 复制",
  "Ca2+",
  "Cl-",
  "A→B",
]) {
  assert.ok(matchesSearch(sample, query), query);
}
for (const query of ["Ca2-", "Cl+", "A←B", "ER", "RNA", "A2+", "C4 missing"]) {
  assert.ok(!matchesSearch(sample, query), query);
}
assert.equal(searchAliases("unknown"), "");
assert.equal(searchAliases("constructor"), "");

for (const [query, expected] of [
  ["真菌", "yeast"],
  ["fungi", "yeast"],
  ["RBC", "erythrocyte"],
  ["神经细胞", "neuron"],
  ["肌细胞", "muscleFibre"],
  ["感光细胞", "rodPhotoreceptor"],
  ["retina 视紫质", "rodRhodopsin"],
  ["ATP合成酶", "atpSynthase"],
  ["植物 mitochondria", "plantMitochondria"],
  ["植物ATP合酶", "atpSynthase"],
  ["神经元myelin", "neuronMyelin"],
  ["兰氏结", "neuronNodes"],
  ["横管", "muscleFibreTriads"],
  ["H₂O₂", "catalase"],
]) {
  const matches = structures(query);
  assert.equal(matches[0]?.id, expected, query);
  assert.deepEqual(
    searchStructurePaths(query),
    matches.map(({ id, zh, en, trail }) => ({ id, zh, en, trail })),
    `Homepage results preserve the picker order and full ancestry for ${query}`,
  );
}
const specialized = structures("", "specialized");
for (const root of [
  "neuron",
  "muscleFibre",
  "erythrocyte",
  "rodPhotoreceptor",
]) {
  const scoped = structures("", root);
  assert.ok(scoped.length > 1);
  assert.deepEqual(
    scoped,
    specialized.filter((entry) => (entry.trail[0] ?? entry.id) === root),
  );
}
assert.equal(structures("myelin", "neuron")[0]?.id, "neuronMyelin");
assert.equal(structures("myelin", "muscleFibre").length, 0);
assert.equal(structures("ER", "neuron").length, 0);

// Search each context independently and retain it in the link. Never combine
// a root from one context with a second root's vocabulary to create a match.
const homeProcess = (id) => homeProcesses.find((entry) => entry.id === id);
for (const [query, id, root] of [
  ["植物 DNA复制", "replication", "plant"],
  ["真菌 glycolysis", "glycolysis", "yeast"],
  ["神经细胞 动作电位", "actionPotential", "neuron"],
  ["动物细胞 肌肉收缩", "muscle", "cell"],
  ["视杆细胞", "phototransduction", "rodPhotoreceptor"],
  ["兰氏结 跳跃传导", "saltatoryConduction", "neuron"],
  ["郎飞结 有髓神经", "saltatoryConduction", "neuron"],
  ["横管 三联体", "excitationContraction", "muscleFibre"],
  ["RyR1 SERCA", "excitationContraction", "muscleFibre"],
  ["骨骼肌兴奋收缩耦联", "excitationContraction", "muscleFibre"],
]) {
  const match = searchProcess(homeProcess(id), query);
  assert.equal(match?.rootId, root, query);
  assert.equal(match.href, `#/${root}?view=process&process=${id}`);
}
assert.equal(searchProcess(homeProcess("replication"), "植物 真菌"), null);
assert.equal(searchProcess(homeProcess("muscle"), "  "), homeProcess("muscle"));
assert.equal(
  searchProcess(homeProcess("muscle"), "肌肉收缩").rootId,
  "muscleFibre",
);

// Exercise real directory filtering, excluding the separate unfiltered sidebar.
const directory = await mkdtemp(join(tmpdir(), "bioscape-discovery-"));
try {
  const browse = await build({
    absWorkingDir: fileURLToPath(new URL("../", import.meta.url)),
    entryPoints: ["src/home/AtlasPage.jsx", "src/home/StructureMatches.jsx"],
    bundle: true,
    packages: "external",
    format: "esm",
    outdir: directory,
    write: false,
    metafile: true,
    logLevel: "silent",
  });
  assert.deepEqual(
    Object.keys(browse.metafile.inputs).filter((file) =>
      /^src\/(hierarchy|compare\/(catalog|specimens)|catalog\/(cellTypes|microbes))\.js$/.test(
        file,
      ),
    ),
    [],
    "Browsing the atlas or searching from home must not load scene descriptions",
  );
  const outfile = join(directory, "directory.cjs");
  await build({
    stdin: {
      resolveDir: fileURLToPath(new URL("../", import.meta.url)),
      contents: `
        import React from "react";
        import { renderToStaticMarkup } from "react-dom/server";
        import ProcessDirectory from "./src/processes/ProcessDirectory.jsx";
        export function render(rootId, query, category) {
          return renderToStaticMarkup(React.createElement(ProcessDirectory, {
            rootId, lang: "zh", initialFilters: { query, category },
          }));
        }
      `,
    },
    platform: "node",
    bundle: true,
    format: "cjs",
    loader: { ".css": "empty" },
    outfile,
    logLevel: "silent",
  });
  const { render } = (await import(pathToFileURL(outfile))).default;
  function cards(root, query, category) {
    const html = render(root, query, category);
    return html.split('class="process-directory-cards"')[1];
  }
  for (const [root, query, title] of [
    ["cell", "DNA复制", "DNA 复制叉"],
    ["cell", "DNA修复", "核苷酸切除修复"],
    ["cell", "RNA剪接", "RNA 加工"],
    ["cell", "ATP合成", "呼吸链与 ATP 合成"],
    ["cell", "Na+", "钠钾泵"],
    ["cell", "Ca2+", "骨骼肌滑动肌丝"],
    ["plant", "C4", "C₄ 与 CAM"],
    ["plant", "CO2", "光呼吸"],
    ["plant", "kalanchoe", "C₄ 与 CAM"],
    ["yeast", "真菌 glycolysis", "糖酵解"],
    ["rodPhotoreceptor", "视杆细胞 transduction", "杆细胞的光转导"],
    ["muscleFibre", "肌纤维Ca2+", "骨骼肌滑动肌丝"],
    ["muscleFibre", "SERCA", "骨骼肌兴奋–收缩耦联"],
    ["neuron", "兰氏结", "跳跃式传导"],
  ]) {
    assert.ok(cards(root, query).includes(title), query);
  }
  assert.match(cards("cell", "Ca2-"), /process-no-results/);
  assert.match(cards("cell", "DNA复制", "energy"), /process-no-results/);
  assert.match(cards("cell", "遗传与调控", "genetics"), /DNA 复制叉/);
} finally {
  await rm(directory, { recursive: true, force: true });
}

console.log(
  "Bilingual atlas, structure picker and process directory search passed.",
);
