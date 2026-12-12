import { readSceneState, sceneHash } from "../exploration/state.js";
import { initialStructureMode } from "../scene/specimenViews.js";

// Only these empty routes are home. Legacy hashes (including query-only shared
// scene links) continue through the existing scene parser unchanged.
export const isHomeHash = (hash) => ["", "#", "#/"].includes(hash);

export const isAtlasHash = (hash) =>
  typeof hash === "string" && hash.split("?")[0] === "#/atlas";
export const isIndexHash = (hash) => isHomeHash(hash) || isAtlasHash(hash);

export const RESUME_STORAGE_KEY = "bioscape-last-scene";

// Resume data is an internal fragment, never a URL supplied to location.href.
export function safeSceneHash(value) {
  return typeof value === "string" &&
    value.length <= 24000 &&
    !isAtlasHash(value) &&
    /^#\/?[a-zA-Z][a-zA-Z0-9/]*(?:\?[^\s#]*)?$/.test(value)
    ? value
    : null;
}

// Native links and same-tab navigation carry the homepage language even when
// storage is unavailable. Existing shared snapshots keep their own language.
export function exploreSceneHash(hash, lang) {
  const safe = safeSceneHash(hash);
  if (!safe) return null;
  const node = safe.slice(1).split("?")[0].split("/").at(-1);
  return readSceneState(safe)
    ? safe
    : sceneHash(safe, { lang, mode: initialStructureMode(node) });
}

// Only an explicit homepage Resume applies its selected language. Original
// shared links and existing history entries retain their serialized language.
export function resumeSceneHash(hash, lang) {
  const safe = safeSceneHash(hash);
  return safe
    ? sceneHash(safe, { ...(readSceneState(safe) || {}), lang })
    : null;
}
