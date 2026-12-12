import { children, rootIds } from "../catalog/startupIndex.js";

// Shared-state validation needs IDs, not the comparison directory's bilingual
// descriptions, references, ancestry records, and search groups. Keep its exact
// first-visit ordering without constructing those directory entries at startup.
export const comparisonIds = [];
const seen = new Set();
function visit(id) {
  if (seen.has(id)) return;
  seen.add(id);
  comparisonIds.push(id);
  for (const child of children[id] || []) visit(child);
}
for (const id of rootIds) visit(id);

const roots = new Set(rootIds);
// Context is optional in older links. Validate a supplied full route against the
// live hierarchy; a matching terminal ID alone does not establish its species.
export function normalizeComparisonPath(id, path) {
  if (
    typeof id !== "string" ||
    !Array.isArray(path) ||
    !path.length ||
    path.length > comparisonIds.length ||
    path.at(-1) !== id ||
    !roots.has(path[0])
  )
    return null;
  for (let index = 0; index < path.length; index++) {
    if (
      typeof path[index] !== "string" ||
      (index > 0 && !children[path[index - 1]]?.includes(path[index]))
    )
      return null;
  }
  return [...path];
}
