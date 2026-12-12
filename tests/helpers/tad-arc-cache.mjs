import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import {
  createTadArcReference,
  assertDuplexPlates,
} from "./tad-arc-reference.mjs";
import { strandSnapshot } from "./chromatin-strand-cache.mjs";

// Only the positions and orientations derived from the rounded DNA path
// change. Derive those from the frozen genomic anchors, never the live mesh.
export function tadArcChecks(model, reference, context, subtree, siteSnapshot) {
  const arc = createTadArcReference(reference.group.userData);
  const at = (s) => arc.sample(s, new Vector3());
  const left = at(0.34),
    right = at(0.66),
    up = new Vector3(0, 1, 0);
  const midpoint = left.clone().lerp(right, 0.5);
  const close = (a, b) => assert(a.distanceTo(b) < 1e-9, context + " locus");
  const data = model.group.userData;
  assert(
    Math.abs(data.contactDistance - left.distanceTo(right)) < 1e-9,
    context,
  );
  assert.deepEqual(
    { ...data, contactDistance: reference.group.userData.contactDistance },
    reference.group.userData,
    context,
  );
  const apex = at((data.leftGenomicAnchor + data.rightGenomicAnchor) / 2);
  apex.y = Math.max(0.3, apex.y) + 0.65;
  for (const [i, position] of [
    [0, apex],
    [2, at(0.23)],
    [3, at(0.77)],
    [4, midpoint],
  ])
    close(new Vector3().fromArray(model.labels[i].position), position);
  return (o, old, i) => {
    if (i < 2)
      return strandSnapshot(
        o,
        old,
        context,
        subtree,
        i === 0 ? arc.sampleA : arc.sampleB,
      );
    if (i === 2)
      return assertDuplexPlates(o, old, arc, context, 150, 0.025, 0.06);
    const fields = ["position"];
    if (i === 4 || i === 5) {
      const s = i === 4 ? 0.23 : 0.77;
      close(o.position, at(s));
      const direction = at(s + 0.001)
        .sub(at(s))
        .normalize()
        .multiplyScalar(i === 4 ? 1 : -1);
      const expected = new Quaternion().setFromUnitVectors(up, direction);
      assert(
        o.quaternion.equals(expected) ||
          o.quaternion
            .toArray()
            .every((v, j) => Math.abs(v - expected.toArray()[j]) < 1e-8),
        context,
      );
      fields.push("quaternion");
    } else if (i <= 8) {
      close(o.position, [left, right, at(0.77)][i - 6]);
    } else {
      assert(i < 18, context);
      const delta = right.clone().sub(left);
      close(o.position, left.clone().lerp(right, (i - 9 + 0.4) / 9));
      close(
        o.scale,
        new Vector3(0.017, Math.max(0.00001, delta.length() / 18), 0.017),
      );
      const expected = new Quaternion().setFromUnitVectors(
        up,
        delta.normalize(),
      );
      assert(Math.abs(o.quaternion.dot(expected) - 1) < 1e-10, context);
      fields.push("quaternion", "scale");
    }
    const saved = fields.map((k) => o[k].clone());
    try {
      for (const k of fields) o[k].copy(old[k]);
      return i === 8 ? siteSnapshot(o, old, context) : subtree(o);
    } finally {
      fields.forEach((k, j) => o[k].copy(saved[j]));
      o.updateMatrixWorld(true);
    }
  };
}
