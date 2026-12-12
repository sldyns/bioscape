import assert from "node:assert/strict";
import { processCacheSnapshot } from "./process-cache-snapshot.mjs";

// The frozen model supplies the full time course, including its stopped queue.
// Only axial offsets outside the pore differ. Keep the old exit count exact.
export function createPlasmodesmataScientificCacheComparison(model, reference) {
  const solutes = (scene) =>
    scene.group.children.filter(
      (o) => o.material?.color?.getHex() === 0xaf705e,
    );
  const current = solutes(model),
    original = solutes(reference);
  assert.equal(original.length, 4);
  assert.equal(current.length, 4);
  return {
    assert(context) {
      const gated =
        reference.group.userData.condition === "callose accumulation";
      const positions = current.map((o) => o.position.x);
      for (const [i, sphere] of current.entries()) {
        const { x, y, z } = original[i].position;
        const outside = x < -1.2 ? -1.2 - x : x > 1.2 ? x - 1.2 : 0;
        const offset = (1.5 - i) * (0.07 * outside ** 2);
        const stop = gated && i ? -1.65 - 0.3 * (i - 1) : Infinity;
        assert.deepEqual(
          sphere.position.toArray(),
          [Math.min(x + offset, stop), y, z],
          `${context}: solute ${i} trajectory`,
        );
        assert.equal(positions[i] > 1.2, x > 1.2, context);
        if (i)
          assert(
            positions[i - 1] - positions[i] >
              current[i - 1].scale.x + sphere.scale.x,
            `${context}: ordered solutes must not overlap`,
          );
      }
      assert.equal(
        model.group.userData.smallSoluteCompleted,
        positions.filter((x) => x > 1.2).length,
        context,
      );
      try {
        current.forEach((o, i) => (o.position.x = original[i].position.x));
        assert.deepEqual(
          processCacheSnapshot(model),
          processCacheSnapshot(reference),
          context,
        );
      } finally {
        current.forEach((o, i) => (o.position.x = positions[i]));
        model.group.updateMatrixWorld(true);
      }
    },
  };
}
