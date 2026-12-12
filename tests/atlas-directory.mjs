import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { rootIds } from "../src/catalog/cellTypes.js";
import {
  comparisonStudies,
  comparisonStudyMode,
} from "../src/compare/studies.js";
import { readSceneState } from "../src/exploration/state.js";
import { children, getNode } from "../src/hierarchy.js";
import { homeProcesses } from "../src/home/catalog.js";
import {
  directory,
  directoryHash,
  filterDirectory,
  itemLink,
  readFilters,
} from "../src/home/directory.js";
import { isAtlasHash, safeSceneHash } from "../src/home/routes.js";
import { searchProcess } from "../src/home/search.js";
import { topics } from "../src/home/topics.js";
import { parseExperience, parsePath, parseProcess } from "../src/navigation.js";
import { processCatalog, processesByRoot } from "../src/processes/catalog.js";
import { specimenGroups } from "../src/home/catalog.js";
import { chapters } from "../src/home/topics.js";
import { initialStructureMode } from "../src/scene/specimenViews.js";

const { metafile } = await build({
  absWorkingDir: fileURLToPath(new URL("../", import.meta.url)),
  entryPoints: ["src/home/directory.js"],
  bundle: true,
  platform: "browser",
  format: "esm",
  write: false,
  metafile: true,
  logLevel: "silent",
});
// View defaults and specimen descriptions are metadata. Geometry stays lazy.
for (const file of Object.keys(metafile.inputs)) {
  assert.doesNotMatch(
    file,
    /node_modules\/three(?:\/|-)|Process\.js$|Scene\w*\.jsx$/,
  );
  assert.doesNotMatch(
    file,
    /\/scene\/(?!specimenViews\.js$)|\/models\/(?!\w+Metadata\.js$)/,
  );
}

const key = ({ kind, id }) => `${kind}:${id}`;
const pathKey = (path) => path.join("/");
const languages = ["zh", "en"];
function exact(actual, expected, label) {
  const remaining = new Set(expected);
  assert.equal(remaining.size, expected.length, label);
  for (const id of actual)
    assert.ok(remaining.delete(id), `${label}: unexpected or duplicate ${id}`);
  assert.equal(
    remaining.size,
    0,
    `${label}: missing ${remaining.values().next().value}`,
  );
}

// Enumerate every route, including shared subtrees reached via different parents.
function* routes(path) {
  yield path;
  for (const child of children[path.at(-1)] || [])
    yield* routes([...path, child]);
}
const paths = rootIds.flatMap((root) => [...routes([root])]);
const structures = [...new Set(paths.map((path) => path.at(-1)))];
const processIds = Object.keys(processCatalog);
const studies = new Map(comparisonStudies.map((study) => [study.id, study]));
const shared = {
  bacterialDNA: "dna",
  yeastChromatin: "chromatin",
  paraMacroPores: "nuclearPores",
  paraMicroPores: "nuclearPores",
};
const image = (id) =>
  rootIds.includes(id)
    ? `home/models/${id}.webp`
    : `atlas/structures/${shared[id] ?? id}.webp`;
assert.equal(rootIds.length, 10);
assert.deepEqual(
  specimenGroups.flatMap((group) => group.ids).sort(),
  [...rootIds].sort(),
);
assert.equal(paths.length, 273);
assert.equal(new Set(paths.map(pathKey)).size, 273);
assert.equal(Object.values(processesByRoot).flat().length, 120);
exact(Object.keys(processesByRoot), rootIds, "process roots");
const counts = {
  structure: structures.length,
  process: processIds.length,
  compare: comparisonStudies.length,
};
assert.deepEqual(counts, { structure: 191, process: 90, compare: 19 });

const cards = directory.flatMap((group) => group.items);
const byKey = new Map(cards.map((card) => [key(card), card]));
exact(
  cards.map(key),
  [
    ...structures.map((id) => "structure:" + id),
    ...processIds.map((id) => "process:" + id),
    ...comparisonStudies.map(({ id }) => "compare:" + id),
  ],
  "catalog cards",
);
assert.equal(directory.length, 12);
assert.equal(chapters.length, 4);
assert.deepEqual(
  chapters.flatMap((chapter) => chapter.topics.map((topic) => topic.id)),
  directory.map((group) => group.id),
);
exact(
  directory.map((g) => g.id),
  topics.map((t) => t.id),
  "topics",
);
for (const group of directory) {
  const source = topics.find((t) => t.id === group.id);
  for (const lang of languages) {
    assert.ok(group.title[lang].trim(), group.id);
    assert.ok(group.question[lang].trim(), group.id);
  }
  assert.equal(source.route.length, 4, group.id);
  for (const step of group.route)
    assert.ok(["process", "structure"].includes(step.kind));
  assert.equal(new Set(source.route).size, 4, group.id);
  assert.deepEqual(
    group.route.map((item) => item.id),
    source.route,
  );
  exact(
    group.items.filter((item) => item.kind !== "compare").map(key),
    [
      ...source.structures.map((id) => "structure:" + id),
      ...source.processes.map((id) => "process:" + id),
    ],
    group.id,
  );
  for (const item of group.route)
    assert.ok(group.items.includes(item), group.id);
  const result = filterDirectory({ topic: group.id });
  assert.deepEqual(
    result.groups.map((g) => g.id),
    [group.id],
  );
  exact(result.groups[0].items.map(key), group.items.map(key), group.id);
}

for (const card of cards) {
  const { id, kind, title, images, choices } = card;
  const study = kind === "compare" ? studies.get(id) : null;
  assert.ok(choices.length, key(card));
  if (kind === "structure") {
    for (const lang of languages)
      assert.equal(title[lang], getNode(id, lang).name);
    assert.deepEqual(images, [image(id)]);
    exact(
      choices.map((c) => pathKey(c.path)),
      paths.filter((path) => path.at(-1) === id).map(pathKey),
      key(card),
    );
    if (!rootIds.includes(id)) {
      const webp = await readFile(
        new URL("../public/" + images[0], import.meta.url),
      );
      assert.equal(webp.toString("ascii", 0, 4), "RIFF", id);
      assert.equal(webp.readUInt32LE(4) + 8, webp.length, id);
      assert.match(webp.toString("ascii", 8, 16), /^WEBPVP8[ XL]$/, id);
    }
  } else if (kind === "process") {
    assert.deepEqual(title, processCatalog[id].title);
    exact(
      choices.map((c) => pathKey(c.path)),
      rootIds.filter((root) => processesByRoot[root].includes(id)),
      key(card),
    );
  } else {
    assert.deepEqual(title, study.title);
    assert.deepEqual(card.paths, study.paths);
    assert.deepEqual(
      images,
      study.paths.map((path) => image(path.at(-1))),
    );
    assert.deepEqual(
      choices.map((c) => c.path),
      [study.paths[0]],
    );
  }
  for (const choice of choices)
    for (const lang of languages) {
      const hash = itemLink(card, choice, lang);
      assert.equal(safeSceneHash(hash), hash);
      assert.equal(hash.split("?")[0], "#/" + pathKey(choice.path));
      assert.deepEqual(parsePath(hash), choice.path);
      assert.equal(
        parseExperience(hash),
        kind === "process" ? "process" : "structure",
      );
      assert.equal(parseProcess(hash), kind === "process" ? id : null);
      // A missing process parameter could silently resolve to a root's default.
      if (kind === "process")
        assert.equal(
          new URLSearchParams(hash.split("?")[1]).get("process"),
          id,
        );
      const state = readSceneState(hash);
      assert.equal(state.lang, lang);
      if (!study) {
        assert.equal(state.compare, undefined);
        assert.equal(state.mode, initialStructureMode(choice.path.at(-1)));
        continue;
      }
      for (const [i, side] of ["left", "right"].entries()) {
        const path = study.paths[i],
          pane = state.compare[side];
        assert.equal(pane.id, path.at(-1));
        assert.deepEqual(pane.path, path);
        assert.equal(pane.mode, comparisonStudyMode(path));
        assert.equal(pane.labels, path.length === 1);
      }
    }
}

const empty = { topic: "", root: "", type: "", q: "" };
assert.equal(directoryHash(empty), "#/atlas");
assert.deepEqual(readFilters("#/atlas"), empty);
assert.deepEqual(
  readFilters("#/atlas?topic=__proto__&root=dna&type=constructor&lang=en"),
  empty,
);
assert.equal(readFilters("#/atlas?q=" + "x".repeat(150)).q, "x".repeat(120));
for (const topic of ["", "all", ...topics.map((t) => t.id)])
  for (const lang of languages) {
    const filters = {
      topic,
      root: "plant",
      type: "process",
      q: "植物 C₄ & Na+/K+ ? #",
    };
    const hash = directoryHash(filters, lang);
    assert.ok(isAtlasHash(hash));
    assert.equal(safeSceneHash(hash), null);
    assert.equal(new URLSearchParams(hash.split("?")[1]).get("lang"), lang);
    assert.deepEqual(readFilters(hash), filters);
  }

function results(filters) {
  const { groups, total } = filterDirectory({ ...empty, ...filters });
  const items = groups.flatMap((group) => group.items);
  assert.equal(items.length, total);
  return items;
}
assert.deepEqual(filterDirectory(empty).counts, counts);
exact(results({ topic: "all" }).map(key), cards.map(key), "all");
// A stable identity lets the grid skip unchanged cards on every keystroke.
// Narrowing paths must never mutate the canonical entry or a guide link.
for (const filters of [{ topic: "all" }, { q: "细胞" }, { type: "process" }]) {
  for (const item of results(filters)) {
    const source = byKey.get(key(item));
    if (item.choices.length === source.choices.length) {
      assert.equal(item, source, key(item));
    } else {
      assert.notEqual(item, source, key(item));
      for (const choice of item.choices)
        assert.ok(source.choices.includes(choice));
    }
  }
}
for (const root of rootIds) {
  // Count each card once, even with several paths or two matching panes.
  const structureIds = [
    ...new Set(paths.filter((p) => p[0] === root).map((p) => p.at(-1))),
  ];
  const compareIds = comparisonStudies
    .filter((s) => s.paths.some((p) => p[0] === root))
    .map((s) => s.id);
  const expected = {
    structure: structureIds,
    process: processesByRoot[root],
    compare: compareIds,
  };
  for (const [type, ids] of Object.entries(expected)) {
    const items = results({ root, type });
    exact(
      items.map(key),
      ids.map((id) => type + ":" + id),
      root,
    );
    for (const item of items) {
      const card = byKey.get(key(item));
      const choices = card.choices.filter(
        (c) => type === "compare" || c.path[0] === root,
      );
      exact(
        item.choices.map((c) => itemLink(item, c, "en")),
        choices.map((c) => itemLink(card, c, "en")),
        key(item),
      );
    }
  }
}

for (const [q, expected] of [
  ["红血球Hb", "structure:erythrocyteCytosol"],
  ["H₂O₂", "structure:catalase"],
  ["  KALANCHOE  ", "process:c4cam"],
  ["Na⁺/K⁺", "process:activeTransport"],
  ["钠钾泵", "process:activeTransport"],
])
  assert.deepEqual(results({ q }).map(key), [expected], q);
assert.equal(results({ q: "Ca²⁻" }).length, 0);
assert.equal(results({ q: "cpDNA", root: "cell" }).length, 0);
assert.deepEqual(
  results({ q: "virus", type: "compare", root: "phage" }).map(key),
  ["compare:bacterium|phage"],
);
const q = "蛋白质合成 酵母";
const matches = results({ q, topic: "proteins", type: "process" });
assert.deepEqual(matches.map(key), ["process:translation"]);
assert.deepEqual(
  matches[0].choices.map((c) => c.path),
  [["yeast"]],
);
assert.ok(byKey.get("process:translation").choices.length > 1);
assert.equal(results({ q, root: "cell" }).length, 0);
const translation = homeProcesses.find((p) => p.id === "translation");
assert.equal(searchProcess(translation, q).href, matches[0].choices[0].href);
assert.equal(searchProcess(translation, " "), translation);
assert.equal(searchProcess(translation, "unknown-xyz"), null);

console.log(
  "Atlas directory PASS: 12 topics, 191 structures (273 paths, 181 detail views), 90 processes (120 root pairs), 19 comparisons, bilingual links and filters.",
);
