import assert from "node:assert/strict";
import { Vector3 } from "three";

// Ordinals 7–34 alternate a three-sphere complex and a single anchor.
// The frozen frame supplies both the closure and the phase, even when its
// radius has reached zero and the angle cannot be recovered from position.
export function ringSnapshot(o, old, i, context, subtree) {
  if (i < 7 || i > 34) return subtree(o);
  const { constrictionFraction: closure, progress } = old.parent.userData;
  const anchor = i % 2 === 0;
  const expectedPosition = old.position.clone();
  const expectedScale = old.scale.clone();
  if (anchor) {
    const radius = 0.78 * (1 - closure) + 0.055;
    expectedScale.multiplyScalar(Math.min(1, 4 * radius));
  } else {
    const radius = Math.max(0.055, 0.98 * (1 - closure));
    const angle = ((i - 7) / 28) * Math.PI * 2 + progress * 0.9;
    expectedPosition.set(
      old.position.x,
      radius * Math.cos(angle),
      radius * Math.sin(angle),
    );
    const limit = 1.4 * radius;
    if (limit < 1 - 0.7 * closure)
      expectedScale.set(0.14, 0.095, 0.095).multiplyScalar(limit);
  }
  const tag = `${context}: ring root ${i}`;
  assert.deepEqual(o.position, expectedPosition, `${tag} position`);
  assert.deepEqual(o.scale, expectedScale, `${tag} scale`);

  // Bound the projection of every rendered sphere onto the YZ plane.
  // A disk inside half the chord cannot intersect its same-ring neighbour.
  const halfChord =
    Math.hypot(o.position.y, o.position.z) * Math.sin(Math.PI / 14);
  const transverse = Math.max(o.scale.y, o.scale.z);
  assert(
    transverse * o.geometry.parameters.radius < halfChord,
    `${tag} spacing`,
  );
  for (const child of o.children) {
    const offset = Math.hypot(child.position.y, child.position.z);
    const extent =
      Math.max(child.scale.y, child.scale.z) * child.geometry.parameters.radius;
    assert(transverse * (offset + extent) < halfChord, `${tag} lobe spacing`);
  }

  if (o.position.equals(old.position) && o.scale.equals(old.scale))
    return subtree(o);
  try {
    o.position.copy(old.position);
    o.scale.copy(old.scale);
    return subtree(o);
  } finally {
    o.position.copy(expectedPosition);
    o.scale.copy(expectedScale);
    o.updateMatrixWorld(true);
  }
}

export function checkRingLabel(model, reference, context) {
  for (const scene of [model, reference]) {
    const origin = new Vector3().applyMatrix4(
      scene.group.children[7].matrixWorld,
    );
    assert.deepEqual(
      scene.labels[5].position,
      origin.toArray(),
      `${context}: label 5 ring anchor`,
    );
  }
}
