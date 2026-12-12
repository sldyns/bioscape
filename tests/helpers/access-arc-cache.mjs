import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { createAccessArcReference } from "./access-arc-reference.mjs";
import { strandSnapshot } from "./chromatin-strand-cache.mjs";
import { assertDuplexPlates } from "./tad-arc-reference.mjs";

// Use only the frozen core and sequence site as inputs. The factor keeps
// its full binding motion relative to that same site on the rounded path.
export function accessArcChecks(model, reference, context, subtree) {
  const arc = createAccessArcReference(reference.group.children[0].position.x);
  const site = arc.sampleSite(0.5, new Vector3());
  const shift = site
    .clone()
    .sub(new Vector3().fromArray(reference.labels[2].position));
  const close = (a, b) =>
    assert(a.distanceTo(b) < 1e-9, context + " attachment");
  for (const i of [2, 3])
    close(
      new Vector3().fromArray(model.labels[i].position),
      new Vector3().fromArray(reference.labels[i].position).add(shift),
    );
  const up = new Vector3(0, 1, 0);
  return (o, old, i) => {
    if (i < 2) return subtree(o);
    if (i === 3)
      return assertDuplexPlates(o, old, arc, context, 164, 0.032, 0.068);
    if (i >= 4 && i <= 6)
      return strandSnapshot(
        o,
        old,
        context,
        subtree,
        [arc.sampleA, arc.sampleB, arc.sampleSite][i - 4],
      );
    const fields = ["position"];
    if (i === 2) close(o.position, old.position.clone().add(shift));
    else {
      assert(i >= 7 && i < 99, context);
      const s = (i - 7 + 0.5) / 92;
      const a = arc.sampleA(s, new Vector3()),
        b = arc.sampleB(s, new Vector3());
      close(o.position, arc.sample(s, new Vector3()));
      close(o.scale, new Vector3(0.017, 0.136, 0.017));
      const expected = new Quaternion().setFromUnitVectors(
        up,
        b.sub(a).normalize(),
      );
      assert(
        o.quaternion
          .toArray()
          .every((v, j) => Math.abs(v - expected.toArray()[j]) < 1e-8),
        context,
      );
      fields.push("quaternion", "scale");
    }
    const saved = fields.map((k) => o[k].clone());
    try {
      for (const k of fields) o[k].copy(old[k]);
      return subtree(o);
    } finally {
      fields.forEach((k, j) => o[k].copy(saved[j]));
      o.updateMatrixWorld(true);
    }
  };
}
