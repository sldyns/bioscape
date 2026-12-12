import assert from "node:assert/strict";
import { rootIds } from "../src/catalog/cellTypes.js";
import {
  browseDirectory,
  choiceLabel,
  displayChoices,
  partsFor,
  searchStructures,
  shelves,
} from "../src/home/browse.js";
import {
  chapters,
  coreStructureCount,
  firstStructures,
} from "../src/home/chapters.js";
import { directory, itemLink, readFilters } from "../src/home/directory.js";

const cards = (groups) => groups.flatMap((group) => group.items);
const ids = (items) => items.map((item) => item.id).sort();
const key = ({ kind, id }) => `${kind}:${id}`;
const pathKey = ({ path }) => path.join("/");
const isModel = (item) => ["specimen", "structure"].includes(item.kind);
const counts = { specimen: 10, structure: 51, process: 90, compare: 19 };
const titles = {
  genome: "细胞核、染色质、核小体、DNA 双螺旋、拟核、质粒",
  energy: "线粒体、ATP 合酶、过氧化物酶体",
  membranes: "细胞膜、细胞壁、磷脂双分子层、膜蛋白、细胞质、液泡、伸缩泡复合体",
  proteins: "核糖体、内质网、高尔基体、运输囊泡、mRNA、tRNA",
  plants: "叶绿体、类囊体系统、Rubisco、胞间连丝",
  motion: "细胞骨架、微管、肌动蛋白丝、中间丝、纤毛、鞭毛",
  neuro: "树突、轴突、髓鞘、轴突末端、肌原纤维、肌节、肌浆网",
  turnover: "溶酶体、口沟与胞口、食物泡",
  division: "中心体、芽体与芽颈",
  microbes: "细胞包被、菌毛、噬菌体头部衣壳、噬菌体尾部",
  vision: "视杆细胞外节、视紫红质、突触小球",
};

function results(filters) {
  const { groups, total, counts } = browseDirectory(filters);
  const items = cards(groups);
  assert.equal(items.length, total);
  assert.equal(new Set(items.map(key)).size, total);
  const byKind = Object.groupBy(items, (item) => item.kind);
  for (const [type, count] of Object.entries(counts))
    if (!filters.type || type === filters.type)
      assert.equal(byKind[type]?.length ?? 0, count, type);
  return items;
}
const all = cards(shelves);
const subjects = chapters.flatMap((chapter) => chapter.topics);
// A hint must always be consumed by a visible card, including when the
// directory is opened directly or the order of the chapters changes.
for (const topic of ["", "all", ...Object.keys(titles)]) {
  const query = `#/atlas?type=structure&topic=${topic}&lang=zh`;
  const grid = results({ topic, type: "structure" });
  for (const width of [390, 700, 701, 944, 1280]) {
    assert.deepEqual(
      firstStructures(query, width),
      grid.slice(0, width <= 700 ? 2 : 3).map((i) => i.choices[0].path.at(-1)),
    );
  }
}
for (const query of [
  "type=structure&q=DNA",
  "type=structure&root=plant",
  "type=structure&topic=specimens",
  "type=structure&topic=unknown",
  "topic=energy",
  "type=process",
  "",
])
  assert.deepEqual(firstStructures("#/atlas?" + query, 944), []);
assert.equal(coreStructureCount, counts.structure);
assert.deepEqual(browseDirectory().counts, counts);
assert.deepEqual(results({ topic: "all" }).map(key), all.map(key));
for (const [type, count] of Object.entries(counts)) {
  const items = results({ type });
  assert.equal(items.length, count);
  assert.ok(items.every((item) => item.kind === type));
}
const legacy = readFilters("#/atlas?topic=specimens&type=structure");
assert.equal(legacy.type, "specimen");
assert.deepEqual(ids(results(legacy)), [...rootIds].sort());
for (const source of directory) {
  const topic = source.id;
  const group = shelves.find((group) => group.id === topic);
  // Guides can still visit a detail (e.g. cristae) between two main cards.
  assert.deepEqual(group.route.map(key), source.route.map(key));
  const items = results({ topic });
  assert.deepEqual(items.map(key), group.items.map(key));
  const subject = subjects.find((subject) => subject.id === topic);
  assert.deepEqual(ids(items.filter(isModel)), [...subject.main].sort(), topic);
  assert.deepEqual(
    items.filter((item) => !isModel(item)).map(key),
    source.items.filter((item) => !isModel(item)).map(key),
  );
  const structures = items.filter((item) => item.kind === "structure");
  assert.deepEqual(
    structures.map((item) => item.title.zh).sort(),
    titles[topic]?.split("、").sort() || [],
    topic,
  );
}

// Only optional steps are equivalent. Free vs ER-bound ribosomes, either
// membrane for aquaporin, and the two bacterial DNA contexts stay distinct.
function context({ path }) {
  const id = path.at(-1);
  if (id === "plantAquaporin" || id === "bacterialDNA") return path.join("/");
  const er = path.includes("plantER") || path.includes("roughER");
  return [path[0], id, er].join("/");
}
function checkSwitcher(item) {
  const options = displayChoices(item);
  const expected = new Set(item.choices.map(context));
  const paths = new Set(item.choices.map(pathKey));
  for (const path of options.map(pathKey)) assert.ok(paths.has(path), path);
  assert.equal(options.length, expected.size, key(item));
  assert.deepEqual(new Set(options.map(context)), expected, key(item));
  if (item.kind === "specimen") return;
  for (const lang of ["zh", "en"]) {
    const labels = options.map((c) => choiceLabel(item, c, lang).trim());
    assert.ok(labels.every(Boolean), key(item));
    assert.equal(new Set(labels).size, options.length, key(item));
  }
}

// Every original name must still find its paths, including details whose
// parent concept has no primary model in that specimen.
const originals = new Map();
for (const item of cards(directory).filter(isModel)) {
  for (const q of [item.title.zh, item.title.en]) {
    const found = searchStructures(q).flatMap((i) => i.choices.map(pathKey));
    for (const path of item.choices.map(pathKey))
      assert.ok(found.includes(path), `${q} missing ${path}`);
  }
  for (const choice of item.choices)
    originals.set(pathKey(choice), { item, choice });
}
assert.equal(originals.size, 273);
// Reorganizing the page must neither drop a path nor give a node two homes.
const owners = new Map();
for (const card of all.filter(isModel)) {
  const names = card.details.map((detail) => detail.title.zh);
  assert.equal(new Set(names).size, names.length, key(card));
  for (const item of [card, ...card.details]) {
    assert.ok(item.choices.length && item.title.zh && item.title.en, key(item));
    checkSwitcher(item);
    for (const choice of item.choices) {
      const path = pathKey(choice);
      const old = originals.get(path);
      assert.ok(old, path);
      originals.delete(path);
      const id = choice.path.at(-1);
      if (owners.has(id)) assert.ok(owners.get(id) === item, id);
      owners.set(id, item);
      for (const lang of ["zh", "en"])
        assert.equal(
          itemLink(item, choice, lang),
          itemLink(old.item, old.choice, lang),
          path,
        );
    }
  }
}
assert.equal(originals.size, 0, originals.keys().next().value);
assert.equal(owners.size, 191);
// Every distinct local view has a link in exactly one details list. Narrowing
// a query to one nucleus/ER must never mix in links from its sibling.
const expectedDetails = [];
const linkedDetails = [];
for (const card of all.filter(isModel)) {
  for (const part of card.details)
    expectedDetails.push(...displayChoices(part).map(pathKey));
  for (const choice of displayChoices(card)) {
    const prefix = pathKey(choice);
    for (const { option } of partsFor(choice)) {
      assert.equal(option.path[0], choice.path[0], prefix);
      if (
        ["nucleus", "roughER"].includes(card.id) ||
        choice.path.at(-1) === "plantRibosome"
      )
        assert.ok(pathKey(option).startsWith(prefix + "/"), prefix);
      linkedDetails.push(pathKey(option));
    }
  }
}
assert.deepEqual(linkedDetails.sort(), expectedDetails.sort());
for (const root of rootIds) {
  const fromRoot = ({ path }) => path[0] === root;
  const expected = all.filter((item) =>
    item.paths
      ? item.paths.some((path) => path[0] === root)
      : item.choices.some(fromRoot),
  );
  const items = results({ root });
  assert.deepEqual(items.map(key), expected.map(key), root);
  for (const item of items.filter(isModel)) {
    const source = expected.find((other) => key(other) === key(item));
    assert.deepEqual(
      item.choices.map(pathKey).sort(),
      source.choices.filter(fromRoot).map(pathKey).sort(),
      key(item),
    );
    checkSwitcher(item);
  }
}

function hit(q, filters = {}) {
  const items = results({ q, type: "structure", ...filters });
  assert.equal(items.length, 1, q);
  return items[0];
}
for (const q of ["ATP 合酶", "ATP synthase"])
  assert.equal(searchStructures(q)[0].id, "atpSynthase", q);
for (const q of ["Inner membrane", "Outer membrane"])
  assert.equal(searchStructures(q)[0].title.en, q);
for (const q of [
  "DNA",
  "ATP 合酶",
  "Inner membrane",
  "Outer membrane",
  "线粒体内膜",
]) {
  const result = results({ q, type: "structure" });
  assert.equal(result[0].id, searchStructures(q)[0].id, q);
}
const dna = searchStructures("DNA");
assert.equal(dna[0].id, "dna");
const dnaIds = ids(dna);
for (const id of ["mitoDNA", "plastidDNA", "phageGenome"])
  assert.ok(dnaIds.includes(id), id);
const options = (item) => displayChoices(item).map(pathKey).sort();
for (const [id, count, ...details] of [
  ["mitochondria", 5, "mitoInner", "cristae", "mitoDNA"],
  ["nucleus", 7, "nucleolus", "paraMacroNucleoli", "nuclearPores", "envelope"],
  ["dna", 4],
]) {
  const card = owners.get(id);
  assert.ok(all.includes(card), id);
  assert.equal(options(card).length, count, id);
  for (const part of details)
    assert.ok(card.details.includes(owners.get(part)), part);
}
for (const [id, ...queries] of [
  ["mitochondria", "线粒体", "mitochondria"],
  ["nucleus", "细胞核", "nucleus"],
  ["nucleoid", "拟核", "nucleoid"],
  ["nucleolus", "核仁", "nucleolus"],
  ["mitoInner", "线粒体内膜", "mitochondrial inner membrane"],
  ["mitoDNA", "线粒体 DNA", "mtDNA"],
  ["plastidDNA", "叶绿体DNA", "cpDNA"],
  ["phageGenome", "噬菌体双链DNA", "phage DNA"],
]) {
  for (const q of queries) {
    const item = hit(q);
    assert.equal(item.title.zh, owners.get(id).title.zh, q);
    assert.equal(item.choices[0].path.at(-1), id, q);
  }
}
for (const q of ["植物线粒体", "plant mitochondria"])
  assert.deepEqual(options(hit(q)), ["plant/plantMitochondria"], q);
assert.deepEqual(
  options(hit("线粒体内膜", { root: "plant", topic: "energy" })),
  ["plant/plantMitochondria/mitoInner"],
);
assert.deepEqual(options(hit("核仁", { root: "paramecium" })), [
  "paramecium/paraMacro/paraMacroNucleoli",
]);
const bacterial = [
  "bacterium/nucleoid/bacterialDNA",
  "bacterium/plasmids/bacterialDNA",
];
for (const q of ["DNA 片段", "DNA片段", "DNA segment"]) {
  const item = hit(q);
  assert.equal(item.title.zh, "DNA 双螺旋");
  assert.deepEqual(
    options(item).filter((p) => p.startsWith("bacterium/")),
    bacterial,
    q,
  );
}
for (const q of ["拟核DNA", "nucleoid DNA"])
  assert.deepEqual(options(hit(q)), [bacterial[0]], q);
for (const q of ["质粒DNA", "plasmid DNA"])
  assert.deepEqual(options(hit(q)), [bacterial[1]], q);
for (const filters of [
  { q: "线粒体内膜", root: "yeast" },
  { q: "plant mitochondria", root: "cell" },
  { q: "质粒DNA", root: "plant" },
  { q: "nucleus", root: "bacterium" },
  { q: "拟核", topic: "energy" },
  { q: "cpDNA", root: "cell" },
])
  assert.equal(
    results({ ...filters, type: "structure" }).length,
    0,
    JSON.stringify(filters),
  );

console.log(
  "Atlas concepts PASS: 51 structures, 10 specimens, 191 nodes, 273 paths, bilingual choices and search.",
);
