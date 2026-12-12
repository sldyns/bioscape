import {
  indexSearchText,
  matchesSearch,
  normalizeSearch,
  searchAliases,
  searchTerms,
} from "./search.js";
import { children, nodeNames, rootIds } from "./startupIndex.js";

// Keep each shared structure's first path per specimen. The atlas also lists
// alternative paths within a specimen, so its directory has a separate walk.
export const structurePaths = [];
for (const root of rootIds) {
  const visited = new Set();
  function visit(id, trail) {
    if (visited.has(id)) return;
    visited.add(id);
    structurePaths.push({ id, trail, ...nodeNames[id] });
    for (const child of children[id] || []) visit(child, [...trail, id]);
  }
  visit(root, []);
}

let searchIndex;
function indexedEntries() {
  if (!searchIndex) {
    searchIndex = structurePaths.map((entry) => {
      const names = [entry.zh, entry.en].map(normalizeSearch);
      const aliases = searchAliases(entry.id);
      const ancestors = entry.trail.flatMap((id) => {
        const parent = nodeNames[id];
        return [parent.zh, parent.en, searchAliases(id)];
      });
      return {
        entry,
        names,
        words: names.join(" ").split(/[^\p{L}\p{N}]+/u),
        aliases: normalizeSearch(aliases).split(/\s+/),
        index: indexSearchText(...names, aliases, ...ancestors),
      };
    });
  }
  return searchIndex;
}

// A named structure ranks ahead of its descendants. Keep each specimen's own
// path for structures shared between species, including deep links from home.
export function searchStructurePaths(query = "", include) {
  const phrase = normalizeSearch(query).replace(/\s+/g, " ");
  if (!phrase) {
    return structurePaths.filter(include ?? ((entry) => !entry.trail.length));
  }
  const terms = searchTerms(phrase);
  const results = [];
  for (const { entry, names, words, aliases, index } of indexedEntries()) {
    if ((include && !include(entry)) || !matchesSearch(index, terms)) continue;
    let rank = names.includes(phrase) ? 20 : aliases.includes(phrase) ? 10 : 0;
    for (const term of terms) {
      if (words.includes(term)) rank += 6;
      else if (aliases.includes(term)) rank += 3;
      else if (names.some((name) => name.includes(term))) rank += 2;
    }
    results.push({ entry, rank });
  }
  return results.sort((a, b) => b.rank - a.rank).map(({ entry }) => entry);
}
