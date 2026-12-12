import widths from "./heroWidths.json" with { type: "json" };

// Only byte-identical posters share a cache key. Keep specimen paths distinct.
const sharedPosters = {
  __proto__: null,
  bacterialDNA: "dna",
  yeastChromatin: "chromatin",
  paraMacroPores: "nuclearPores",
  paraMicroPores: "nuclearPores",
};
export const structurePosterId = (id) => sharedPosters[id] ?? id;

// These posters use object-fit: contain. In these landscape slots the height,
// not the entire width of the grid column, limits each square image.
export const heroSizes =
  "(max-width: 680px) clamp(246px, 79vw - 67px, 376px), (max-width: 900px) 309px, clamp(359px, 38vw - 86px, 474px)";
export const modelSizes =
  "(max-width: 680px) calc(45vw - 28px), (max-width: 1000px) calc(29.4vw - 16px), min(14.7vw - 20px, 185px)";
export const itemSizes =
  "(max-width: 700px) 46vw, (max-width: 990px) 30vw, (max-width: 1160px) 22vw, min(17vw, 237px)";

export function chapterSizes(path) {
  // The animal cell is always the initial poster. Reuse its exact candidate
  // even when both images intersect before the first response is cached.
  if (path === "home/models/cell.webp") return heroSizes;
  return path.startsWith("atlas/")
    ? "(max-width: 680px) 135px, (max-width: 970px) 182px, clamp(147px, 14.67vw - 18px, 192px)"
    : "(max-width: 680px) 101px, (max-width: 970px) 136px, clamp(110px, 11vw - 14px, 144px)";
}

export function posterSrcSet(src) {
  const path = src.match(
    /(?:^|\/)((?:home\/models|atlas\/structures)\/([^/]+)\.webp)$/,
  );
  const candidates = path && widths[path[1]];
  if (!candidates) return;
  const base = src.slice(0, -path[1].length);
  return candidates
    .map((w, i) => {
      const url =
        i === candidates.length - 1
          ? src
          : `${base}home/responsive/${path[2]}-${w}.webp`;
      return `${url} ${w}w`;
    })
    .join(", ");
}
