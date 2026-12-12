import assert from "node:assert/strict";
import { BufferGeometry, Quaternion, Vector3 } from "three";

// Only the cross sections of these five meshes may differ from ae697be.
// Verify each chromatin center against the frozen path, and each TAD center
// against the independent arc construction. Topology and appearance are frozen.
const widths = new Map([
  ["nucleosome-DNA-A", 0.038],
  ["nucleosome-DNA-B", 0.038],
  ["fixed-sequence-site", 0.085],
  ["TAD-DNA-A", 0.025],
  ["TAD-DNA-B", 0.025],
]);
const sides = 8;
const point = (attr, i) => new Vector3().fromBufferAttribute(attr, i);

function checkSurface(geometry, original, width, context, sample) {
  const { position, normal } = geometry.attributes;
  for (const attr of [position, normal]) {
    assert.equal(attr.count, original.count);
    assert.equal(attr.itemSize, 3);
    assert.equal(attr.array.constructor, Float32Array);
    assert.equal(attr.normalized, false);
  }
  const rings = [];
  for (let i = 0; i < position.count; i += sides) {
    const center = new Vector3();
    if (sample) sample(i / (position.count - sides), center);
    else {
      for (let j = 0; j < sides; j++) center.add(point(original, i + j));
      center.divideScalar(sides);
    }
    const x = point(normal, i),
      y = point(normal, i + 2);
    const t = new Vector3().crossVectors(x, y).normalize();
    rings.push({ center, x, y, t });
  }
  const delta = new Vector3(),
    axis = new Vector3(),
    q = new Quaternion();
  const radial = new Vector3(),
    vertex = new Vector3(),
    edge = new Vector3();
  for (let i = 0; i < rings.length; i++) {
    const { center, x, y, t } = rings[i],
      prev = rings[i - 1],
      next = rings[i + 1];
    let radius = width;
    axis.set(0, 0, 0);
    for (const neighbor of [prev, next]) {
      if (!neighbor) continue;
      delta.subVectors(neighbor.center, center);
      // Distance to the line at which the two adjacent ring planes meet.
      const sine = edge.crossVectors(t, neighbor.t).length();
      if (sine > 0)
        radius = Math.min(
          radius,
          (0.999 * Math.abs(delta.dot(neighbor.t))) / sine,
        );
      axis.addScaledVector(delta.normalize(), neighbor === prev ? -1 : 1);
    }
    // Reconstruct the tangent from historical Float32 centers. Verify the
    // shortest rotation independently of the implementation's reflections.
    assert(axis.normalize().distanceTo(t) < 0.0005, context + " tangent " + i);
    if (prev)
      axis.copy(prev.x).applyQuaternion(q.setFromUnitVectors(prev.t, t));
    else axis.set(t.y, -t.x, 0).normalize();
    assert(axis.distanceTo(x) < 1e-6, context + " twist " + i);
    assert(
      Math.abs(y.dot(x)) < 1e-6 && Math.abs(y.lengthSq() - 1) < 1e-6,
      context,
    );
    assert(radius > 0, context);
    if (sample) assert.equal(radius, width, context + " loop pinch");
    for (let j = 0; j < sides; j++) {
      const angle = (j * Math.PI) / 4,
        k = i * sides + j;
      radial
        .copy(x)
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(y, Math.sin(angle));
      assert(
        vertex.fromBufferAttribute(normal, k).distanceTo(radial) < 1e-6,
        context + " normal " + k,
      );
      radial.multiplyScalar(radius).add(center);
      assert(
        vertex.fromBufferAttribute(position, k).distanceTo(radial) < 2e-6,
        context + " profile " + k,
      );
    }
  }
  const index = geometry.index;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    vertex.fromBufferAttribute(position, a);
    edge.fromBufferAttribute(position, b).sub(vertex);
    delta.fromBufferAttribute(position, c).sub(vertex);
    // The two vertices on the same ring share an outward-facing edge.
    radial.fromBufferAttribute(
      normal,
      Math.floor(a / sides) === Math.floor(b / sides) ? a : b,
    );
    assert(edge.cross(delta).dot(radial) > 0, context + " inverted face " + i);
  }
}

export function strandSnapshot(mesh, reference, context, snapshot, sample) {
  const width = widths.get(reference.name);
  if (!width) return snapshot(mesh);
  // Three omits opacity >= 1 in material JSON. Compare it explicitly.
  assert.equal(mesh.material.opacity, reference.material.opacity, context);
  const geometry = mesh.geometry,
    old = reference.geometry;
  checkSurface(
    geometry,
    old.attributes.position,
    width,
    context + " " + reference.name,
    sample,
  );
  const bounds = new BufferGeometry();
  bounds.setAttribute("position", geometry.attributes.position);
  bounds.computeBoundingBox();
  bounds.computeBoundingSphere();
  assert.deepEqual(geometry.boundingBox, bounds.boundingBox, context);
  assert.deepEqual(geometry.boundingSphere, bounds.boundingSphere, context);
  // Keep the exact original snapshot check for every field except the
  // independently verified vertex data and derived bounds. No fixture edits.
  const normalized = Object.create(geometry);
  normalized.attributes = {
    ...geometry.attributes,
    position: old.attributes.position,
    normal: old.attributes.normal,
  };
  normalized.boundingBox = old.boundingBox;
  normalized.boundingSphere = old.boundingSphere;
  try {
    mesh.geometry = normalized;
    return snapshot(mesh);
  } finally {
    mesh.geometry = geometry;
  }
}
