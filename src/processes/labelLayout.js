// Labels are annotations, not opaque panels over the model. Long descriptions
// live in the key; only short notation and small numbered markers enter canvas.
export const isShortNotation = (text) =>
  [...text].length <= 5 && !/[\s\p{Script=Han}]/u.test(text);

// Count displayed annotations, not source slots: symbols and inactive labels
// must not leave holes in the marker/key sequence.
export function annotationNumbers(labels, lang) {
  let number = 0;
  return labels.map((label) => {
    const text = label.text[lang] ?? label.text.zh ?? label.text.en ?? "";
    return label.active !== false && !isShortNotation(text) ? ++number : null;
  });
}

// The same offsets are tried in the same order for every frame of a lesson.
// Share them across markers, including the four outward-facing quadrants.
const markerOffsets = (x, y) => [
  [x, y],
  [-x, y],
  [x, -y],
  [0, -32],
  [0, 32],
  [-38, 0],
  [38, 0],
];
const leftOffsets = [markerOffsets(-20, -18), markerOffsets(-20, 18)];
const rightOffsets = [markerOffsets(20, -18), markerOffsets(20, 18)];
const notationOffsets = [
  [0, 0],
  [0, -24],
  [0, 24],
  [-28, 0],
  [28, 0],
];

export function placeLabel(
  anchor,
  size,
  viewport,
  occupied,
  numbered,
  protectedAnchors = [],
) {
  const side = anchor.x < viewport.width / 2 ? leftOffsets : rightOffsets;
  const candidates = numbered
    ? side[anchor.y < viewport.height / 2 ? 0 : 1]
    : notationOffsets;
  const halfWidth = size.width / 2,
    halfHeight = size.height / 2;
  let fallback = null;
  candidate: for (const offset of candidates) {
    const x = anchor.x + offset[0],
      y = anchor.y + offset[1];
    const left = x - halfWidth,
      right = x + halfWidth;
    const top = y - halfHeight,
      bottom = y + halfHeight;
    if (
      left < 8 ||
      right > viewport.width - 8 ||
      top < 8 ||
      bottom > viewport.height - 8
    )
      continue;
    for (const other of occupied) {
      if (
        left < other.right + 5 &&
        right > other.left - 5 &&
        top < other.bottom + 5 &&
        bottom > other.top - 5
      )
        continue candidate;
    }
    // Allocate a rectangle only for a usable candidate. Keep the first such
    // position as a fallback when every alternative would cover a target.
    if (numbered) {
      for (const other of protectedAnchors) {
        if (
          other !== anchor &&
          other.x >= left - 3 &&
          other.x <= right + 3 &&
          other.y >= top - 3 &&
          other.y <= bottom + 3
        ) {
          fallback ??= { x, y, rect: { left, right, top, bottom } };
          continue candidate;
        }
      }
    }
    return { x, y, rect: { left, right, top, bottom } };
  }
  return fallback;
}
