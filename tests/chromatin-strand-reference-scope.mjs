import assert from "node:assert/strict";
import access from "../src/processes/modules/chromatin/chromatinAccessProcess.js";
import tad from "../src/processes/modules/chromatin/tadProcess.js";
import oldAccess from "./fixtures/process-cache-a-reference-ae697be/src/processes/modules/chromatin/chromatinAccessProcess.js";
import oldTad from "./fixtures/process-cache-a-reference-ae697be/src/processes/modules/chromatin/tadProcess.js";
import { createRefinementComparison } from "./helpers/process-refinement-20261015-cache.mjs";
import { disposeCacheModel } from "./helpers/process-cache-snapshot.mjs";

// Exercise the new geometric comparison itself. A normal, contour, winding,
// instance, anchor or semantic change must not disappear in normalization.
let rejected = 0;
for (const [id, definition, historical] of [
  ["chromatinAccess", access, oldAccess],
  ["tad", tad, oldTad],
]) {
  const model = definition.create({ rootId: "cell" });
  const reference = historical.create({ rootId: "cell" });
  try {
    const comparison = createRefinementComparison(id, model, reference);
    const check = () => comparison.assert(id);
    function disturb(obj, key) {
      const saved = obj[key];
      try {
        obj[key] += 1;
        assert.throws(check, assert.AssertionError);
        rejected++;
      } finally {
        obj[key] = saved;
      }
    }
    const objects = model.group.children;
    for (const progress of [0.41, 0.52, 0.86, 0.41]) {
      const parameters = { condition: "boundaryDeleted" };
      for (const scene of [model, reference])
        scene.update(progress, parameters);
      check();
    }
    for (const i of id === "tad" ? [0, 1] : [4, 5, 6]) {
      const g = objects[i].geometry;
      disturb(g.attributes.position.array, 50);
      disturb(g.attributes.normal.array, 51);
      disturb(g.index.array, 47);
      disturb(g.boundingSphere, "radius");
      disturb(objects[i].material, "opacity");
    }
    if (id === "tad") {
      disturb(model.group.userData, "contactDistance");
      disturb(model.labels[4].position, 1);
      disturb(objects[2].children[1].instanceMatrix.array, 28);
      disturb(objects[5].quaternion, "w");
      disturb(objects[8].position, "x");
      disturb(objects[11].scale, "y");
    }
    check();
  } finally {
    disposeCacheModel(model);
    disposeCacheModel(reference);
  }
}
assert.equal(rejected, 31);
console.log(
  "Chromatin and TAD reference scope passed. Rejected",
  rejected,
  "mutations.",
);
