import assert from "node:assert/strict";
import { placeLabel } from "../src/processes/labelLayout.js";

// Independent reference for the original priority, clearance and fallback
// rules. The fast path reuses its offset tables across many points and frames.
function reference(anchor, size, view, occupied, numbered, targets) {
  const xOffset = anchor.x < view.width / 2 ? -20 : 20;
  const yOffset = anchor.y < view.height / 2 ? -18 : 18;
  const offsets = numbered
    ? [
        [xOffset, yOffset],
        [-xOffset, yOffset],
        [xOffset, -yOffset],
        [0, -32],
        [0, 32],
        [-38, 0],
        [38, 0],
      ]
    : [
        [0, 0],
        [0, -24],
        [0, 24],
        [-28, 0],
        [28, 0],
      ];
  const available = offsets
    .map(([dx, dy]) => {
      const x = anchor.x + dx;
      const y = anchor.y + dy;
      return {
        x,
        y,
        rect: {
          left: x - size.width / 2,
          right: x + size.width / 2,
          top: y - size.height / 2,
          bottom: y + size.height / 2,
        },
      };
    })
    .filter(
      ({ rect: r }) =>
        r.left >= 8 &&
        r.right <= view.width - 8 &&
        r.top >= 8 &&
        r.bottom <= view.height - 8 &&
        occupied.every(
          (o) =>
            r.left >= o.right + 5 ||
            r.right <= o.left - 5 ||
            r.top >= o.bottom + 5 ||
            r.bottom <= o.top - 5,
        ),
    );
  const clear = ({ rect: r }) =>
    targets.every(
      (p) =>
        p === anchor ||
        p.x < r.left - 3 ||
        p.x > r.right + 3 ||
        p.y < r.top - 3 ||
        p.y > r.bottom + 3,
    );
  return (numbered ? available.find(clear) : null) ?? available[0] ?? null;
}

let checks = 0;
for (const view of [
  { width: 390, height: 260 },
  { width: 836, height: 366 },
]) {
  for (let frame = 0; frame < 120; frame++) {
    const center = { x: view.width / 2, y: view.height / 2 };
    const targets = [center, { ...center }];
    for (let i = 0; i < 16; i++) {
      const phase = frame * 0.04 + i * 2.4;
      targets.push({
        x: center.x + Math.cos(phase) * (i % 3 ? 39 : center.x),
        y: center.y + Math.sin(phase) * (i % 3 ? 27 : center.y),
      });
    }
    const occupied = [];
    for (const [index, anchor] of targets.entries()) {
      const numbered = (index + frame) % 4 !== 0;
      const size = { width: index === 0 ? 42 : numbered ? 21 : 33, height: 21 };
      const input = [anchor, size, view, occupied, numbered, targets];
      const expected = reference(...input);
      assert.deepEqual(placeLabel(...input), expected);
      if (expected) occupied.push(expected.rect);
      checks++;
    }
  }
}
console.log(
  `Process label movement and dense placement: ${checks} exact matches`,
);
