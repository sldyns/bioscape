import assert from "node:assert/strict";
import { Vector3 } from "three";

// The fixed spiral is rotated rigidly about Y, leaving the 20 radial
// water trajectories unchanged. Compare the full mesh at its historical
// position only after checking all three coordinates and the new clearance.
export function soluteSnapshot(mesh, old, i, context, subtree) {
  if (i < 26 || i >= 56) return subtree(mesh);
  const p = old.position.clone().applyAxisAngle(new Vector3(0, 1, 0), -0.036);
  assert(p.distanceTo(mesh.position) < 1e-12, context + " solute " + i);
  const saved = mesh.position.clone();
  try {
    mesh.position.copy(old.position);
    return subtree(mesh);
  } finally {
    mesh.position.copy(saved);
    mesh.updateMatrixWorld(true);
  }
}
export function checkSolutes(model, context) {
  const { children } = model.group;
  const target = children[30];
  assert(target.visible, context);
  const front = target.position.clone();
  front.z += target.scale.z;
  assert(
    front.distanceTo(new Vector3().fromArray(model.labels[0].position)) < 1e-10,
    context + " solute label",
  );
  const closest = new Vector3();
  for (let j = 0; j < 20; j++) {
    const water = children[6 + j];
    assert.equal(water.name, "osmotic-water-" + j);
    const theta = (j * Math.PI) / 10;
    const x = Math.cos(theta),
      z = Math.sin(theta);
    for (const solute of children.slice(26, 56)) {
      const p = solute.position;
      const r = Math.max(1.1, Math.min(3.3, p.x * x + p.z * z));
      closest.set(x * r, 0.05 + 0.15 * Math.sin(3 * theta), z * r);
      assert(
        closest.distanceTo(p) - solute.scale.x - water.scale.x > 0.095,
        context + " tracer clearance",
      );
    }
  }
}
