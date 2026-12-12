import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mergeWorldGeometry } from "../src/scene/mergeWorldGeometry.js";

function compare(meshes) {
  const copies = meshes.map(({ geometry, matrixWorld }) =>
    new T.BufferGeometry().copy(geometry).applyMatrix4(matrixWorld),
  );
  const reference = mergeGeometries(copies);
  const actual = mergeWorldGeometry(meshes);
  assert.deepEqual(
    Object.keys(actual.attributes),
    Object.keys(reference.attributes),
  );
  assert.deepEqual(actual.groups, reference.groups);
  assert.deepEqual(actual.drawRange, reference.drawRange);
  const attributes = (geometry) => [
    ...Object.values(geometry.attributes),
    geometry.index,
  ];
  const expected = attributes(reference);
  for (const [i, attr] of attributes(actual).entries()) {
    if (!attr) {
      assert.equal(expected[i], null);
      continue;
    }
    assert.equal(attr.array.constructor, expected[i].array.constructor);
    assert.equal(attr.normalized, expected[i].normalized);
    assert.equal(attr.itemSize, expected[i].itemSize);
    assert.equal(attr.gpuType, expected[i].gpuType);
    assert.deepEqual(
      new Uint8Array(attr.array.buffer),
      new Uint8Array(expected[i].array.buffer),
    );
  }
  const buffers = attributes(actual)
    .filter(Boolean)
    .map((a) => a.array.buffer);
  structuredClone(buffers, { transfer: buffers });
  for (const { geometry } of meshes)
    for (const attr of attributes(geometry))
      if (attr)
        assert(
          attr.array.byteLength > 0,
          "Worker transfer detached a source buffer",
        );
}

for (const indexed of [true, false])
  test(`world merge preserves exact attributes and repeated placements (indexed=${indexed})`, () => {
    const geometry = new T.BoxGeometry(0.95, 0.36, 1.2);
    geometry.computeTangents();
    const colors = Uint8Array.from(
      { length: geometry.attributes.position.count * 3 },
      (_, i) => i * 19,
    );
    geometry.setAttribute("color", new T.BufferAttribute(colors, 3, true));
    const source = indexed ? geometry : geometry.toNonIndexed();
    const world = new T.Group();
    world.scale.set(1.5, 0.6, 2.3);
    world.rotation.set(0.15, 0.75, -0.21);
    for (let i = 0; i < 3; i++) {
      const mesh = new T.Mesh(source);
      mesh.position.set(-i, i, i / 2);
      mesh.rotation.set(0.75 * i, 0, 0.25 * i);
      mesh.scale.set(1, 0.5, i ? -2 : 1);
      world.add(mesh);
    }
    world.updateMatrixWorld(true);
    const before = source.clone();
    compare(world.children);
    for (const [key, attribute] of Object.entries(before.attributes))
      assert.deepEqual(attribute.array, source.attributes[key].array);
    assert.deepEqual(before.index?.array, source.index?.array);
  });

test("width uses the largest referenced index, including the primitive restart boundary", () => {
  function mesh(count, indices) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(count * 3), 3),
    );
    geometry.setIndex(indices);
    return new T.Mesh(geometry);
  }
  const first = mesh(65532, [0, 1, 2]);
  compare([first, mesh(5, [0, 1, 2])]);
  compare([first, mesh(5, [0, 1, 3])]);
});
