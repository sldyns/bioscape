import { nodeNames } from "../catalog/startupIndex.js";
import { searchTerms } from "../catalog/search.js";
import { directory, filterEntry } from "./directory.js";
import { matchStructures } from "./conceptSearch.js";

// Labels for the concept, independent of the particular model on display.
const titles = {
  vacuole: ["液泡", "Vacuole"],
  roughER: ["内质网", "Endoplasmic reticulum"],
  neuronAxon: ["轴突", "Axon"],
  neuronMyelin: ["髓鞘", "Myelin sheath"],
  muscleFibreSarcomere: ["肌节", "Sarcomere"],
  phageHead: ["噬菌体头部衣壳", "Phage capsid"],
  phageTail: ["噬菌体尾部", "Phage tail"],
  rodOuterSegment: ["视杆细胞外节", "Rod outer segment"],
};

function shelf(group) {
  const records = new Map(
    group.items.filter((i) => i.kind === "structure").map((i) => [i.id, i]),
  );
  const main = group.concepts.map(({ id, variants, details }) => {
    const source = records.get(id);
    const [zh, en] = titles[id] || [];
    // Only coalesce names inside the same parent. A bacterial outer membrane
    // and a mitochondrial outer membrane must remain distinct search targets.
    const parts = new Map();
    for (const child of details) {
      const record = records.get(child);
      const name = record.title.zh;
      if (!parts.has(name))
        parts.set(name, {
          ...record,
          topic: group.id,
          detail: true,
          choices: [],
        });
      parts.get(name).choices.push(...record.choices);
    }
    return {
      ...source,
      topic: group.id,
      kind: group.id === "specimens" ? "specimen" : "structure",
      title: zh ? { zh, en } : source.title,
      choices: variants.flatMap((node) => records.get(node).choices),
      details: [...parts.values()],
    };
  });
  const other = group.items.filter((i) => i.kind !== "structure");
  return { ...group, main, other, items: [...main, ...other] };
}

export const shelves = directory.map(shelf);
const structures = shelves.flatMap((group) => group.main);
export function searchStructures(query) {
  return matchStructures(structures, query);
}

// Collapse navigation shortcuts, keeping both bacterial DNA contexts and
// the two different membranes carrying aquaporin.
function viewKey({ path }) {
  return path
    .filter(
      (id, i) =>
        i === path.length - 1 || (id !== "cytoplasm" && id !== "nucleosome"),
    )
    .join("/");
}
export function displayChoices(item) {
  if (item.choices.length < 2 || item.kind !== "structure") return item.choices;
  const seen = new Set();
  return item.choices.filter((choice) => {
    const key = viewKey(choice);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Assign each local view before search can narrow the list of parents.
// A specimen may have two nuclei or both free and ER-bound ribosomes.
// If it has no model of the parent, offer the detail on the specimen itself.
const localViews = new Map();
for (const item of structures) {
  const views = displayChoices(item).map(viewKey);
  for (const part of item.details) {
    for (const option of displayChoices(part)) {
      const path = viewKey(option);
      const root = option.path[0];
      const key =
        views.find((view) => path.startsWith(view + "/")) ||
        views.find((view) => view.startsWith(root + "/")) ||
        root;
      if (!localViews.has(key)) localViews.set(key, []);
      localViews.get(key).push({ part, option });
    }
  }
}
export function partsFor(choice) {
  return localViews.get(viewKey(choice)) || [];
}

export function choiceLabel(item, choice, lang) {
  const path = choice.path;
  const name = (id) => nodeNames[id][lang];
  const root = name(path[0]);
  if (item.kind === "process") return root;
  if (item.kind === "compare")
    return item.paths.map((p) => name(p.at(-1))).join(" / ");
  if (item.kind === "specimen")
    return lang === "zh" ? "整体标本" : "Whole specimen";
  const id = path.at(-1);
  let context;
  if (
    id === "paraMacro" ||
    id === "paraMicro" ||
    id === "roughER" ||
    id === "smoothER" ||
    id === "muscleFibreNuclei"
  )
    context = id;
  else if (path[1] === "paraMacro" || path[1] === "paraMicro")
    context = path[1];
  else if (id === "bacterialDNA" || id === "plantAquaporin")
    context = path.at(-2);
  else if (path.includes("plantER") && path.length > 2) context = "plantER";
  else if (path.includes("boundRibosomes")) context = "boundRibosomes";
  else if (item.detail && path.length > 2) context = path.at(-2);
  return context && context !== path[0] ? root + " · " + name(context) : root;
}

export function browseDirectory({
  q = "",
  root = "",
  topic = "",
  type = "",
} = {}) {
  const counts = { specimen: 0, structure: 0, process: 0, compare: 0 };
  const scope =
    topic && topic !== "all"
      ? shelves.filter((group) => group.id === topic)
      : shelves;
  const terms = searchTerms(q);
  const grouped = new Map();
  let total = 0;
  function add(id, item) {
    if (!item) return;
    counts[item.kind]++;
    if (type && type !== item.kind) return;
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id).push(item);
    total++;
  }
  // Rank across the entire scope first. Preserve that order when grouping
  // hits, so a specimen's DNA fragment cannot outrank the DNA concept.
  if (terms.length) {
    const matches = matchStructures(
      scope === shelves ? structures : scope.flatMap((g) => g.main),
      q,
      root,
    );
    for (const item of matches) add(item.topic, item);
  }
  for (const group of scope) {
    if (!terms.length)
      for (const item of group.main)
        add(group.id, filterEntry(item, root, terms));
    for (const item of group.other)
      add(group.id, filterEntry(item, root, terms));
  }
  const groups = Array.from(grouped, ([id, items]) => ({
    ...shelves.find((g) => g.id === id),
    items,
  }));
  return { counts, groups, total };
}
