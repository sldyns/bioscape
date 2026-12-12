import {
  indexSearchText,
  matchesSearch,
  normalizeSearch,
  searchAliases,
  searchTerms,
} from "../catalog/search.js";
import { nodeNames } from "../catalog/startupIndex.js";

// A concept title applies to every version. The original node names and
// aliases (70S, mtDNA, etc.) apply only to the path that actually uses them.
const vocabulary = new Map();
const titles = new WeakMap();
const adjectives = {
  Bacterium: "bacterial",
  Mitochondrion: "mitochondrial",
  Nucleus: "nuclear",
};
function words({ zh, en }, aliases = "") {
  return {
    index: indexSearchText(zh, en, aliases, adjectives[en]),
    names: [zh, en].map((name) => normalizeSearch(name).replace(/\s+/g, "")),
  };
}
function nodeWords(id) {
  if (!vocabulary.has(id)) {
    const { zh, en } = nodeNames[id];
    const aliases = searchAliases(id);
    const prefixes = [zh, ...aliases.split(" "), zh.replace(/细胞$/, "")]
      .filter((name) => /^\p{Script=Han}{2,}$/u.test(name))
      .sort((a, b) => b.length - a.length);
    vocabulary.set(id, { ...words({ zh, en }, aliases), prefixes });
  }
  return vocabulary.get(id);
}

function weight(entry, term) {
  if (entry.names.includes(term)) return 4;
  if (entry.index.words.has(term)) return 3;
  return matchesSearch(entry.index, [term]) ? 1 : 0;
}

function relevance({ path, index }, title, owner, terms, phrase) {
  const node = nodeWords(path.at(-1));
  if (title.names.includes(phrase) || node.names.includes(phrase)) return 5;
  const ancestors = path.slice(0, -1).map(nodeWords);
  let score = 0;
  for (let term of terms) {
    // Accept 植物线粒体内膜 as well as 植物 线粒体 内膜. Strip only
    // full qualifiers on this path, never arbitrary fragments of a name.
    for (const { prefixes } of ancestors) {
      const prefix = prefixes.find(
        (p) => term.length >= p.length + 2 && term.startsWith(p),
      );
      if (prefix) term = term.slice(prefix.length);
    }
    const local = Math.max(weight(title, term), weight(node, term));
    // "Myelin" is a stronger match than "myelinated" in the specimen name.
    if (ancestors.some((a) => weight(a, term) >= Math.max(1, local))) continue;
    if (!local && !matchesSearch(index, [term])) return 0;
    if (owner && weight(owner, term) >= local) continue;
    score += local;
  }
  // A path may qualify a match but an ancestor alone cannot produce a hit.
  return score / terms.length;
}

export function matchStructures(items, query, root = "") {
  const terms = searchTerms(query);
  if (!terms.length && !root) return items;
  const phrase = terms.join("");
  const results = [];
  function add(item, owner) {
    if (!titles.has(item.title)) titles.set(item.title, words(item.title));
    const title = titles.get(item.title);
    let rank = 0;
    const choices = item.choices.filter((choice) => {
      if (root && choice.path[0] !== root) return false;
      if (!terms.length) return true;
      const score = relevance(choice, title, owner, terms, phrase);
      rank = Math.max(rank, score);
      return score > 0;
    });
    if (choices.length) {
      const match =
        choices.length === item.choices.length ? item : { ...item, choices };
      const result =
        owner && !match.detail ? { ...match, detail: true } : match;
      results.push({ rank, item: result });
    }
    if (terms.length)
      for (const detail of item.details || []) add(detail, title);
  }
  for (const item of items) add(item);
  return results
    .sort(
      (a, b) =>
        b.rank - a.rank || Number(!!a.item.detail) - Number(!!b.item.detail),
    )
    .map(({ item }) => item);
}
