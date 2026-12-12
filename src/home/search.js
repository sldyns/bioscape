import {
  indexSearchText,
  matchesSearch,
  searchAliases,
} from "../catalog/search.js";
import { nodeNames } from "../catalog/startupIndex.js";
import { experienceHash } from "../navigation.js";
import { processCategories } from "../processes/catalog.js";

export { normalizeSearch as normalizeHomeSearch } from "../catalog/search.js";

export function nodeKeywords(id) {
  const { zh, en } = nodeNames[id];
  return [zh, en, searchAliases(id)];
}

// Index each root independently. A specimen-specific search must open the
// result in that specimen, even if it has a different default on the homepage.
const contexts = new Map();
export function processContexts(entry) {
  if (!contexts.has(entry.id)) {
    const { title, summary, category, id, roots } = entry;
    const group = processCategories[category];
    contexts.set(
      id,
      roots.map((root) => ({
        path: [root],
        href: experienceHash([root], "process", id),
        index: indexSearchText(
          title.zh,
          title.en,
          summary.zh,
          summary.en,
          group.zh,
          group.en,
          searchAliases(id),
          ...nodeKeywords(root),
        ),
      })),
    );
  }
  return contexts.get(entry.id);
}

export function searchProcess(entry, query) {
  if (!query.trim()) return entry;
  const match = processContexts(entry).find((context) =>
    matchesSearch(context.index, query),
  );
  return match ? { ...entry, rootId: match.path[0], href: match.href } : null;
}
