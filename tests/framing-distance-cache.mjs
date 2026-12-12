import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { createFramingDistanceCache } from "../src/scene/framingDistanceCache.js";
import {
  boxFitDistance,
  explodedFitDistance,
} from "../src/scene/viewFraming.js";

function fixture() {
  const parts = [
    {
      userData: {
        frameBounds: new THREE.Box3(
          new THREE.Vector3(-3, -1, -0.5),
          new THREE.Vector3(1, 2, 0.75),
        ),
        offset: new THREE.Vector3(-1, 0.2, 0.1),
      },
    },
    {
      userData: {
        frameBounds: new THREE.Box3(
          new THREE.Vector3(1, -2, -1),
          new THREE.Vector3(4, 1, 1),
        ),
        offset: new THREE.Vector3(1, -0.2, 0.3),
      },
    },
  ];
  const state = {
    presentation: { parts },
    nodeId: "neuron",
    mode: "explode",
    explode: 35,
    camera: new THREE.PerspectiveCamera(36, 1.5, 0.1, 100),
    minDistance: 4,
  };
  const calls = [];
  const exact = (oriented, camera, separation) => {
    camera.updateMatrixWorld();
    const axes = oriented
      ? [0, 1, 2].map((i) =>
          new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, i),
        )
      : null;
    return Math.max(
      state.minDistance,
      explodedFitDistance(
        state.presentation?.parts ?? [],
        separation ?? state.explode / 100,
        camera.aspect,
        camera.fov,
        axes,
      ),
    );
  };
  const cache = createFramingDistanceCache((...args) => {
    calls.push(args);
    return exact(...args);
  });
  return { state, calls, cache, exact };
}

test("ordinary fit reuses an exact value during camera-only movement", () => {
  const { state, calls, cache, exact } = fixture();
  const expected = exact(false, state.camera, null);
  assert.equal(cache.get(state), expected);
  for (const angle of [0.2, 0.5, -0.4]) {
    state.camera.position.set(Math.sin(angle) * 12, 2, Math.cos(angle) * 12);
    state.camera.lookAt(0, 0, 0);
    assert.equal(exact(false, state.camera, null), expected);
    assert.equal(cache.get(state), expected);
  }
  assert.equal(calls.length, 1, "Unchanged framing data must not scan parts");
});

test("each ordinary framing dependency invalidates the single cached value", () => {
  const { state, calls, cache, exact } = fixture();
  cache.get(state);
  const changes = [
    () => (state.camera.aspect = 0.6),
    () => (state.camera.fov = 42),
    () => (state.minDistance = 20),
    () => (state.mode = "section"),
    () => (state.explode = 85),
    () => (state.nodeId = "ribosome"),
    () => (state.presentation = { parts: state.presentation.parts }),
    () => (state.presentation.parts = [...state.presentation.parts]),
    () => state.presentation.parts.pop(),
    () => (state.camera = state.camera.clone()),
    () => (state.presentation = null),
  ];
  for (const change of changes) {
    const before = calls.length;
    change();
    assert.equal(cache.get(state), exact(false, state.camera, null));
    assert.equal(calls.length, before + 1);
    cache.get(state);
    assert.equal(calls.length, before + 1, "The new state is cached");
  }
});

test("oriented, custom-camera and explicit-separation fits bypass the cache", () => {
  const { state, calls, cache, exact } = fixture();
  const ordinary = cache.get(state);
  const exported = state.camera.clone();
  exported.aspect = 9 / 16;
  exported.rotation.set(0.2, 0.3, -0.1);
  for (const args of [
    [true, state.camera, null],
    [false, exported, null],
    [false, state.camera, 0],
    [false, state.camera, 0.8],
    [true, exported, 0.4],
  ]) {
    for (let repeat = 0; repeat < 2; repeat++) {
      const before = calls.length;
      assert.equal(cache.get(state, ...args), exact(...args));
      assert.equal(calls.length, before + 1);
      assert.deepEqual(
        calls.at(-1),
        args,
        "Original fit arguments are retained",
      );
    }
  }
  const before = calls.length;
  assert.equal(cache.get(state), ordinary);
  assert.equal(calls.length, before, "Exports must not replace the live fit");
});

test("presentation invalidation admits changed stored bounds and offsets", () => {
  const { state, calls, cache, exact } = fixture();
  const before = cache.get(state);
  const part = state.presentation.parts[0];
  part.userData.frameBounds.min.x -= 4;
  part.userData.offset.x -= 3;
  cache.invalidate();
  const after = cache.get(state);
  assert.equal(after, exact(false, state.camera, null));
  assert.notEqual(after, before);
  assert.equal(calls.length, 2);
});

test("a failed fit is retried and does not poison the previous state", () => {
  const { state } = fixture();
  let calls = 0;
  let fail = false;
  const cache = createFramingDistanceCache(() => {
    calls++;
    if (fail) throw new Error("fit unavailable");
    return state.explode + 0.123456789;
  });
  const first = cache.get(state);
  state.explode = 90;
  fail = true;
  assert.throws(() => cache.get(state), /fit unavailable/);
  assert.throws(() => cache.get(state), /fit unavailable/);
  state.explode = 35;
  assert.equal(cache.get(state), first);
  assert.equal(calls, 3);
  state.explode = 90;
  fail = false;
  assert.equal(cache.get(state), 90.123456789);
  assert.equal(calls, 4);
});

test("perspective support matches every corner for oblique, panned and exploded views", () => {
  const box = new THREE.Box3(
    new THREE.Vector3(-1.7, -3, -0.3),
    new THREE.Vector3(2, 1.8, 2.1),
  );
  const offset = new THREE.Vector3(-0.85, 0.3, 1.3);
  for (const angle of [0, -1.4, 0.55, Math.PI]) {
    const rotation = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(angle * 0.6, angle, -angle * 2),
    );
    const axes = [0, 1, 2].map((i) =>
      new THREE.Vector3().setFromMatrixColumn(rotation, i),
    );
    for (const amount of [-1, 0, 0.6, 1])
      for (const aspect of [0.46, 1, 1.8]) {
        const ky = 1.09 / Math.tan(Math.PI / 10),
          kx = ky / aspect;
        let expected = -Infinity;
        for (const x of [box.min.x, box.max.x])
          for (const y of [box.min.y, box.max.y])
            for (const z of [box.min.z, box.max.z]) {
              const v = new THREE.Vector3(x, y, z).addScaledVector(
                offset,
                amount,
              );
              expected = Math.max(
                expected,
                v.dot(axes[2]) +
                  Math.max(
                    Math.abs(v.dot(axes[0])) * kx,
                    Math.abs(v.dot(axes[1])) * ky,
                  ),
              );
            }
        const actual = boxFitDistance(box, offset, amount, axes, kx, ky);
        assert.ok(Math.abs(expected - actual) < 1e-12);
        if (angle === 0)
          assert.equal(
            actual,
            boxFitDistance(box, offset, amount, null, kx, ky),
          );
      }
  }
  assert.equal(boxFitDistance(new THREE.Box3(), offset, 0, null, 1, 1), 0);
});
