import { children, nodeNames } from "../catalog/startupIndex.js";
import { comparisonStudies, comparisonStudyMode } from "../compare/studies.js";
import { sceneHash } from "../exploration/state.js";
import { pathHash } from "../navigation.js";
import {
  indexSearchText,
  matchesSearch,
  searchTerms,
} from "../catalog/search.js";
import { homeModels, homeProcesses } from "./catalog.js";
import { nodeKeywords, processContexts } from "./search.js";
import { exploreSceneHash } from "./routes.js";
import { structurePosterId } from "./heroImages.js";
import { topics } from "./topics.js";

export const kinds = ["specimen", "structure", "process", "compare"];
const specimens = new Map(homeModels.map((model) => [model.id, model]));
const pathsByNode = new Map();
function collect(path) {
  const id = path.at(-1);
  if (!pathsByNode.has(id)) pathsByNode.set(id, []);
  pathsByNode.get(id).push(path);
  for (const child of children[id] || []) collect([...path, child]);
}
for (const root of specimens.keys()) collect([root]);

export const structureImage = (id) =>
  specimens.get(id)?.image || `atlas/structures/${structurePosterId(id)}.webp`;
function structure(id) {
  const title = nodeNames[id];
  const choices = pathsByNode.get(id).map((path) => ({
    path,
    href: pathHash(path),
    index: indexSearchText(...path.flatMap(nodeKeywords)),
  }));
  return {
    id,
    kind: "structure",
    title,
    images: [structureImage(id)],
    choices,
  };
}
const processes = new Map(
  homeProcesses.map((process) => [process.id, process]),
);
function processItem(id) {
  const entry = processes.get(id);
  return {
    id,
    kind: "process",
    title: entry.title,
    images: [entry.image],
    choices: processContexts(entry),
  };
}
function comparison({ id, title, paths, observation }) {
  return {
    id,
    kind: "compare",
    title,
    images: paths.map((path) => structureImage(path.at(-1))),
    paths,
    choices: [
      {
        path: paths[0],
        index: indexSearchText(
          title.zh,
          title.en,
          observation?.zh,
          observation?.en,
          ...paths.flat().flatMap(nodeKeywords),
        ),
      },
    ],
  };
}

// Give each comparison one home. Its second model remains searchable and
// selecting either specimen must keep both panes in the link.
const pairedTopics = {
  "neuron|muscleFibre": "neuro",
  "bacterium|phage": "microbes",
};
function comparisonTopic(study) {
  return (
    pairedTopics[study.id] ||
    topics.find((topic) => topic.structures.includes(study.paths[0].at(-1))).id
  );
}
export const directory = topics.map((topic) => {
  const items = [
    ...topic.structures.map(structure),
    ...topic.processes.map(processItem),
    ...comparisonStudies
      .filter((study) => comparisonTopic(study) === topic.id)
      .map(comparison),
  ];
  return {
    ...topic,
    items,
    route: topic.route.map((id) => items.find((item) => item.id === id)),
  };
});

function pane(path) {
  return {
    id: path.at(-1),
    path,
    mode: comparisonStudyMode(path),
    labels: path.length === 1,
  };
}
function buildItemLink(item, choice, lang) {
  if (item.kind === "compare") {
    const [left, right] = item.paths;
    return sceneHash(pathHash(left), {
      lang,
      compare: { left: pane(left), right: pane(right) },
    });
  }
  return exploreSceneHash(choice.href, lang);
}

// A choice always belongs to one catalogue entry. Keep the two possible
// scene snapshots lazy, and share them across searches, guides and returns.
const links = { zh: new WeakMap(), en: new WeakMap() };
export function itemLink(item, choice, lang) {
  const cache = lang === "en" ? links.en : links.zh;
  if (!cache.has(choice)) cache.set(choice, buildItemLink(item, choice, lang));
  return cache.get(choice);
}

export function readFilters(hash) {
  const search = new URLSearchParams(hash.split("?")[1]);
  const topic = search.get("topic"),
    root = search.get("root"),
    type = search.get("type");
  return {
    topic: topic === "all" || topics.some((t) => t.id === topic) ? topic : "",
    root: specimens.has(root) ? root : "",
    // Older homepage links used the structure filter for whole specimens.
    type:
      topic === "specimens" && type === "structure"
        ? "specimen"
        : kinds.includes(type)
          ? type
          : "",
    q: (search.get("q") || "").slice(0, 120),
  };
}
export function directoryHash(filters, lang) {
  const search = new URLSearchParams();
  for (const key of ["topic", "root", "type", "q"])
    if (filters[key]) search.set(key, filters[key]);
  if (lang) search.set("lang", lang);
  return "#/atlas" + (search.size ? "?" + search : "");
}

export function filterEntry(item, root, terms) {
  if (!root && !terms.length) return item;
  const choices = item.choices.filter(
    (choice) =>
      (!root ||
        (item.paths
          ? item.paths.some((path) => path[0] === root)
          : choice.path[0] === root)) &&
      matchesSearch(choice.index, terms),
  );
  if (!choices.length) return null;
  return choices.length === item.choices.length ? item : { ...item, choices };
}

// The ungrouped index is retained for path-level coverage checks.
export function filterDirectory({ q, root, type, topic }) {
  const counts = { structure: 0, process: 0, compare: 0 };
  const groups = [];
  const terms = searchTerms(q);
  for (const group of directory) {
    if (topic && topic !== "all" && topic !== group.id) continue;
    const items = [];
    for (const item of group.items) {
      const match = filterEntry(item, root, terms);
      if (!match) continue;
      counts[item.kind]++;
      if (!type || type === item.kind) items.push(match);
    }
    if (items.length) groups.push({ ...group, items });
  }
  return {
    groups,
    counts,
    total: groups.reduce((sum, group) => sum + group.items.length, 0),
  };
}
