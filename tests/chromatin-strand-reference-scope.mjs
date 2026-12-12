import assert from "node:assert/strict";
import { Line3, Ray, Vector3 } from "three";
import access from "../src/processes/modules/chromatin/chromatinAccessProcess.js";
import tad from "../src/processes/modules/chromatin/tadProcess.js";
import oldAccess from "./fixtures/process-cache-a-reference-ae697be/src/processes/modules/chromatin/chromatinAccessProcess.js";
import oldTad from "./fixtures/process-cache-a-reference-ae697be/src/processes/modules/chromatin/tadProcess.js";
import { createRefinementComparison } from "./helpers/process-refinement-20261015-cache.mjs";
import { disposeCacheModel } from "./helpers/process-cache-snapshot.mjs";

// At the wrap exit, ring 314 used to jump by 0.089 in a single 0.001 seek.
// Track both strand centers and their radial frames: a roll about a stationary
// tangent would be invisible to a center-only check.
function checkTransition(objects, seek) {
  const strands = objects.slice(4, 6);
  const rungs = objects.slice(7, 99);
  const center = (position, i) =>
    new Vector3()
      .fromBufferAttribute(position, i)
      .lerp(new Vector3().fromBufferAttribute(position, i + 4), 0.5);
  seek(0.542);
  const before = strands.map(({ geometry: { attributes } }) => ({
    position: attributes.position.clone(),
    normal: attributes.normal.clone(),
  }));
  const rotations = rungs.map((rung) => rung.quaternion.clone());
  seek(0.543);
  let maxJump = 0;
  strands.forEach(({ geometry, name }, strand) => {
    const { position, normal } = geometry.attributes;
    const old = before[strand];
    for (let i = 0; i < position.count; i += 8) {
      const jump = center(position, i).distanceTo(center(old.position, i));
      maxJump = Math.max(maxJump, jump);
      const radial = new Vector3().fromBufferAttribute(normal, i);
      assert(
        radial.dot(new Vector3().fromBufferAttribute(old.normal, i)) > 0,
        `${name} ring ${i / 8} rolled abruptly`,
      );
    }
  });
  assert(maxJump < 0.03, `0.542 to 0.543 strand displacement ${maxJump}`);
  rungs.forEach(({ quaternion }, i) => {
    assert(quaternion.angleTo(rotations[i]) < Math.PI / 2, `rung ${i} flipped`);
  });
}

// At the inside of a bend the closest point on the opposite strand can
// be several rings away. Compare entire finite chords, not matched indices.
function checkTadClearance(objects) {
  const [a, b] = objects.slice(0, 2).map(({ geometry }) => {
    const p = geometry.attributes.position;
    return Array.from({ length: p.count / 8 }, (_, i) =>
      new Vector3()
        .fromBufferAttribute(p, i * 8)
        .lerp(new Vector3().fromBufferAttribute(p, i * 8 + 4), 0.5),
    );
  });
  const ray = new Ray(),
    nearest = new Vector3(),
    segment = new Line3();
  const diameter = 0.05;
  for (let i = 1; i < a.length; i++) {
    const length = a[i].distanceTo(a[i - 1]);
    ray.origin.copy(a[i - 1]);
    ray.direction.subVectors(a[i], a[i - 1]).normalize();
    for (let j = 1; j < b.length; j++) {
      const reach = length + diameter + b[j - 1].distanceTo(b[j]);
      if (a[i - 1].distanceToSquared(b[j - 1]) > reach * reach) continue;
      let d2 = ray.distanceSqToSegment(b[j - 1], b[j], nearest);
      if (nearest.distanceToSquared(ray.origin) > length * length) {
        segment.set(b[j - 1], b[j]).closestPointToPoint(a[i], true, nearest);
        d2 = nearest.distanceToSquared(a[i]);
      }
      assert(
        d2 > diameter * diameter,
        "TAD strand collision at " + i + "/" + j,
      );
    }
  }
}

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
      assert(Number.isFinite(saved), `missing mutation target ${key}`);
      try {
        obj[key] += 1;
        assert.throws(check, assert.AssertionError);
        rejected++;
      } finally {
        obj[key] = saved;
      }
    }
    const objects = model.group.children;
    const parameters =
      id === "tad"
        ? { condition: "boundaryDeleted" }
        : { hydrolysis: "active" };
    function seek(progress) {
      for (const scene of [model, reference])
        scene.update(progress, parameters);
      check();
    }
    for (const progress of [0.41, 0.52, 0.86, 0.41]) seek(progress);
    for (const i of id === "tad" ? [0, 1] : [4, 5, 6]) {
      const g = objects[i].geometry;
      disturb(g.attributes.position.array, 50);
      disturb(g.attributes.normal.array, 51);
      disturb(g.index.array, 47);
      disturb(g.boundingSphere, "radius");
      disturb(objects[i].material, "opacity");
    }
    if (id === "tad") {
      for (const t of [0, 0.532, 0.58, 0.828, 1, 0.41]) {
        seek(t);
        checkTadClearance(objects);
        if (t === 0.58) disturb(model.labels[0].position, 1);
      }
      disturb(model.group.userData, "contactDistance");
      disturb(model.labels[4].position, 1);
      disturb(objects[2].children[1].instanceMatrix.array, 28);
      disturb(objects[5].quaternion, "w");
      disturb(objects[8].position, "x");
      disturb(objects[11].scale, "y");
    } else {
      checkTransition(objects, seek);
      // The two bends at 0.543 are near strand rings 107/314, nucleotide
      // samples 44/128 and rungs 24/72. Test both sides of the wrap.
      disturb(objects[4].geometry.attributes.position.array, 107 * 8 * 3);
      disturb(objects[5].geometry.attributes.normal.array, 314 * 8 * 3 + 1);
      const [phosphates, sugars, baseA, baseB] = objects[3].children;
      disturb(phosphates.instanceMatrix.array, 2 * 44 * 16 + 12);
      disturb(sugars.instanceMatrix.array, (2 * 128 + 1) * 16 + 13);
      disturb(baseA.instanceMatrix.array, 44 * 16 + 5);
      disturb(baseB.instanceMatrix.array, 128 * 16 + 14);
      disturb(phosphates.boundingBox.min, "x");
      disturb(baseB.boundingSphere, "radius");
      disturb(objects[7 + 24].position, "z");
      disturb(objects[7 + 72].quaternion, "x");
      disturb(objects[7 + 72].scale, "y");
      disturb(objects[0].position, "x");
      // The sequence site traverses the entry fillet near the halfway point.
      seek(0.51);
      disturb(objects[2].position, "y");
      disturb(objects[6].geometry.attributes.position.array, 15 * 8 * 3);
      disturb(model.labels[3].position, 2);
      disturb(model.labels[2].position, 0);
      disturb(model.group.userData, "sequenceSite");
    }
    check();
  } finally {
    disposeCacheModel(model);
    disposeCacheModel(reference);
  }
}
assert.equal(rejected, 49);
console.log(
  "Chromatin and TAD reference scope passed. Rejected",
  rejected,
  "mutations.",
);
