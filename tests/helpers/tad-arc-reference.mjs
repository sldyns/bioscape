import assert from "node:assert/strict";
import { Box3, Euler, Matrix4, Quaternion, Sphere, Vector3 } from "three";
import { processCacheSnapshot } from "./process-cache-snapshot.mjs";

export const TAD_JOIN_RADIUS = 0.1;

export function createTadArcReference(userData) {
  const { leftGenomicAnchor: left, rightGenomicAnchor: right } = userData;
  const length = 12,
    a = TAD_JOIN_RADIUS,
    d = 0.2,
    contactAngle = Math.asin((d - 0.15) / a),
    offset = a * contactAngle,
    floor = -0.9 - a + Math.sqrt(a * a - (d - 0.15) ** 2);
  const half = (length * (right - left)) / 2 + offset;
  assert(left >= 0 && right <= 1 && half > d);
  // Newton iteration from the long-arc end, independent of bisection.
  let theta = Math.PI;
  for (let i = 0; i < 14; i++)
    theta -=
      (d * theta - half * Math.sin(theta)) / (d - half * Math.cos(theta));
  const radius = half / theta;
  assert(
    theta > 0 &&
      theta < Math.PI &&
      Math.abs(radius * Math.sin(theta) - d) < 1e-12,
  );
  const r = radius - a,
    centerY = floor + a - radius * Math.cos(theta);
  const middle = (left + right) / 2;
  function sample(s, out) {
    // Signed distance from the top of the loop. Extend both straight arms
    // outside [0,1] so endpoint chords have the same length as interior ones.
    const arc = length * (s - middle);
    if (Math.abs(arc) <= r * theta)
      return out.set(r * Math.sin(arc / r), centerY + r * Math.cos(arc / r), 0);
    if (Math.abs(arc) >= half)
      return out.set(Math.sign(arc) * (d + Math.abs(arc) - half), floor, 0);
    const angle = (half - Math.abs(arc)) / a;
    return out.set(
      Math.sign(arc) * (d - a * Math.sin(angle)),
      floor + a * (1 - Math.cos(angle)),
      0,
    );
  }

  for (const [s, x] of [
    [left, -0.15],
    [right, 0.15],
  ])
    assert(
      sample(s, new Vector3()).distanceTo(new Vector3(x, -0.9, 0)) < 1e-12,
    );
  const prev = new Vector3(),
    next = new Vector3();
  function rail(s, out, side) {
    sample(s, out);
    sample(s - 1 / 500, prev);
    sample(s + 1 / 500, next);
    // Average the two directed chord angles along their shorter turn.
    const incoming = Math.atan2(out.y - prev.y, out.x - prev.x);
    const turn = Math.atan2(next.y - out.y, next.x - out.x) - incoming;
    const heading = incoming + Math.atan2(Math.sin(turn), Math.cos(turn)) / 2;
    const across = side * 0.06 * Math.cos(220 * s);
    return out.set(
      out.x + across * Math.sin(heading),
      out.y - across * Math.cos(heading),
      -side * 0.06 * Math.sin(220 * s),
    );
  }
  return {
    sample,
    sampleA: (s, out) => rail(s, out, 1),
    sampleB: (s, out) => rail(s, out, -1),
  };
}

export function assertDuplexPlates(
  root,
  reference,
  arc,
  context,
  count,
  size,
  halfWidth,
) {
  assert.equal(root.name, "paired-sugar-phosphate-and-base-plates", context);
  assert.equal(root.children.length, 4, context);
  assert.equal(reference.children.length, 4, context);
  const actual = new Matrix4(),
    expected = new Matrix4();
  const center = new Vector3(),
    point = new Vector3(),
    axis = new Vector3(),
    anchor = new Vector3();
  const up = new Vector3(0, 1, 0),
    rotation = new Quaternion();
  const scale = new Vector3(),
    angle = new Euler();
  const box = new Box3(),
    sphere = new Sphere();
  const boxes = root.children.map(() => new Box3());
  const spheres = root.children.map(() => new Sphere());
  root.children.forEach((mesh, i) => {
    const old = reference.children[i];
    const attribute = mesh.instanceMatrix;
    assert(mesh.isInstancedMesh && old.isInstancedMesh, context);
    assert.equal(mesh.count, i < 2 ? 2 * count : count, context);
    assert.equal(attribute.count, mesh.count, context);
    assert.equal(attribute.array.length, 16 * mesh.count, context);
    assert.equal(attribute.array.constructor, Float32Array, context);
    for (const key of [
      "count",
      "itemSize",
      "meshPerAttribute",
      "normalized",
      "usage",
      "gpuType",
      "name",
    ])
      assert.equal(
        attribute[key],
        old.instanceMatrix[key],
        context + " " + key,
      );
  });
  function check(batch, index, position) {
    const mesh = root.children[batch];
    actual.fromArray(mesh.instanceMatrix.array, index * 16);
    expected.compose(position, rotation, scale);
    for (let k = 0; k < 16; k++) {
      const x = expected.elements[k],
        value = actual.elements[k];
      // Bound double-precision solver differences before quantizing to the
      // renderer's Float32 format, including values at rounding midpoints.
      if (!(value >= Math.fround(x - 1e-10) && value <= Math.fround(x + 1e-10)))
        assert.fail(
          `${context}: plate ${batch}, instance ${index}, matrix[${k}] = ${value}, expected ${x}`,
        );
    }
    const primitive = reference.children[batch].geometry;
    boxes[batch].union(box.copy(primitive.boundingBox).applyMatrix4(actual));
    spheres[batch].union(
      sphere.copy(primitive.boundingSphere).applyMatrix4(actual),
    );
  }
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) / count;
    arc.sample(s, center);
    for (let side = 0; side < 2; side++) {
      const index = i * 2 + side;
      (side ? arc.sampleB : arc.sampleA)(s, point);
      rotation.identity();
      scale.setScalar(size);
      check(0, index, point);
      axis.subVectors(center, point);
      rotation.setFromEuler(angle.set(Math.PI / 2, 0, s * 18));
      scale.setScalar(size * 1.4);
      check(1, index, anchor.copy(point).addScaledVector(axis, 0.23));
      anchor.copy(point).addScaledVector(axis, 0.55);
      rotation.setFromUnitVectors(up, axis.normalize());
      scale.set(size * 0.75, halfWidth * 0.7, size * 0.42);
      check(2 + side, i, anchor);
    }
  }
  root.children.forEach((mesh, i) => {
    assert.deepEqual(mesh.boundingBox, boxes[i], context + " plate box " + i);
    assert.deepEqual(
      mesh.boundingSphere,
      spheres[i],
      context + " plate sphere " + i,
    );
  });
  const normalized = Object.create(root);
  normalized.children = root.children.map((mesh, i) => {
    const old = reference.children[i];
    const attribute = mesh.instanceMatrix;
    // A shallow view keeps the live scene and the immutable reference intact.
    // Only these three independently verified fields may vary.
    const view = Object.create(mesh);
    view.instanceMatrix = Object.create(attribute);
    view.instanceMatrix.array = old.instanceMatrix.array;
    view.boundingBox = old.boundingBox;
    view.boundingSphere = old.boundingSphere;
    return view;
  });
  return processCacheSnapshot({ group: normalized, labels: [] });
}
