import assert from "node:assert/strict";
import { Euler, Object3D, Quaternion, TorusGeometry } from "three";
import { processCacheSnapshot } from "./process-cache-snapshot.mjs";
import { accessArcChecks } from "./access-arc-cache.mjs";
import { tadArcChecks } from "./tad-arc-cache.mjs";
import { soluteSnapshot, checkSolutes } from "./osmotic-solute-cache.mjs";
import { ringSnapshot, checkRingLabel } from "./division-ring-cache.mjs";
import manifest from "./process-refinement-20261015-manifest.mjs";
export const refinementIDs = Object.keys(manifest);
// These are the replaced assemblies. Other roots retain complete byte/state
// equality, except for individually verified fields in the adapters below.
const changed = {
  bacterialDivision: [2, 3, 4, 5],
  chromatinAccess: [1],
  tad: [3],
  dnaRepair: [9, 10, 14],
  osmoticBalance: [],
};
const movedLabels = {
  bacterialDivision: [2, 3, 5, 7, 8],
  chromatinAccess: [1, 2, 3],
  tad: [0, 2, 3, 4], // Positions checked against the analytic DNA path below.
  dnaRepair: [],
  osmoticBalance: [0],
};
const reviewedRepairLabelText = {
  5: {
    before: {
      zh: "完整模板与暴露碱基",
      en: "Intact template and exposed bases",
    },
    after: { zh: "完整模板链", en: "Intact template strand" },
  },
  8: {
    before: {
      zh: "从 3′ 端填补 · 5′ → 3′",
      en: "Fill from 3′ end · 5′ → 3′",
    },
    after: {
      zh: "DNA 聚合酶 · 5′ → 3′",
      en: "DNA polymerase · 5′ → 3′",
    },
  },
};
const repairBases = new Set([
  "damaged-strand-attached-bases",
  "intact-template-attached-bases",
  "repair-patch-attached-bases",
]);
function subtree(group) {
  return processCacheSnapshot({ group, labels: [] });
}
function tadSiteGeometrySnapshot(geometry) {
  // Reuse the existing byte-level geometry digest without the mesh transform.
  const probe = new Object3D();
  probe.geometry = geometry;
  return subtree(probe).geometry;
}
function assertTadSiteGeometry(geometry, radius, context) {
  assert.equal(geometry?.type, "TorusGeometry", `${context}: site torus`);
  const expected = new TorusGeometry(radius, 0.032, 10, 56);
  try {
    assert.deepEqual(
      geometry.parameters,
      expected.parameters,
      `${context}: exact reviewed torus parameters`,
    );
    // A renderer may have lazily populated bounds. Validate their values too.
    if (geometry.boundingBox !== null) expected.computeBoundingBox();
    if (geometry.boundingSphere !== null) expected.computeBoundingSphere();
    const attributeShape = (attribute) => ({
      buffer: attribute?.isBufferAttribute === true,
      interleaved: attribute?.isInterleavedBufferAttribute === true,
      count: attribute?.count,
      itemSize: attribute?.itemSize,
      normalized: attribute?.normalized,
      usage: attribute?.usage,
      gpuType: attribute?.gpuType,
      name: attribute?.name,
    });
    assert.deepEqual(
      attributeShape(geometry.index),
      attributeShape(expected.index),
      `${context}: exact reviewed index metadata`,
    );
    assert.deepEqual(
      Object.keys(geometry.attributes).sort(),
      Object.keys(expected.attributes).sort(),
      `${context}: exact reviewed attribute set`,
    );
    for (const name of Object.keys(expected.attributes))
      assert.deepEqual(
        attributeShape(geometry.attributes[name]),
        attributeShape(expected.attributes[name]),
        `${context}: exact reviewed ${name} metadata`,
      );
    assert.deepEqual(geometry.morphAttributes, expected.morphAttributes);
    assert.equal(geometry.morphTargetsRelative, expected.morphTargetsRelative);
    assert.deepEqual(geometry.userData, expected.userData);
    assert.equal(
      tadSiteGeometrySnapshot(geometry),
      tadSiteGeometrySnapshot(expected),
      `${context}: exact reviewed torus attributes, indices and bounds`,
    );
  } finally {
    expected.dispose();
  }
}
function tadDeletedSiteSnapshot(object, reference, context) {
  for (const [side, node, radius, angle] of [
    ["current", object, 0.36, -Math.PI / 3],
    ["reference", reference, 0.2, 0],
  ]) {
    assert(
      node.isMesh && node.type === "Mesh",
      `${context}: ${side} TAD site mesh`,
    );
    assertTadSiteGeometry(node.geometry, radius, `${context}: ${side}`);
    const expectedRotation = new Euler(angle, 0, 0, "XYZ");
    assert.deepEqual(
      node.rotation.toArray(),
      expectedRotation.toArray(),
      `${context}: ${side} exact reviewed site rotation`,
    );
    assert.deepEqual(
      node.quaternion.toArray(),
      new Quaternion().setFromEuler(expectedRotation).toArray(),
      `${context}: ${side} exact reviewed site quaternion`,
    );
    assert(
      !Array.isArray(node.material) && node.material?.isMaterial,
      `${context}: ${side} TAD site has one material`,
    );
    assert(node.material.color?.isColor, `${context}: ${side} TAD site color`);
    assert.equal(
      node.material.depthTest,
      true,
      `${context}: ${side} depth test`,
    );
    assert.equal(
      node.material.depthWrite,
      true,
      `${context}: ${side} depth write`,
    );
  }
  assert.equal(
    reference.material.color.getHex(),
    0xbdada1,
    `${context}: historical site color`,
  );
  assert.equal(
    object.material.color.getHex(),
    0x71527d,
    `${context}: reviewed site color`,
  );
  // Normalize only the exact reviewed marker shape, rotation and earlier color.
  // Position, scale, visibility, material/depth and semantic state remain exact.
  const geometry = object.geometry,
    rotation = object.rotation.clone(),
    color = object.material.color,
    savedColor = color.clone();
  try {
    object.geometry = reference.geometry;
    object.rotation.copy(reference.rotation);
    color.copy(reference.material.color);
    return subtree(object);
  } finally {
    object.geometry = geometry;
    object.rotation.copy(rotation);
    color.copy(savedColor);
    object.updateMatrixWorld(true);
  }
}
function repairBaseSnapshot(object, reference, root, context) {
  assert(object.isInstancedMesh && reference.isInstancedMesh);
  assert.equal(object.count, 80);
  assert.equal(object.count, reference.count);
  const attribute = object.instanceMatrix,
    array = attribute.array,
    old = reference.instanceMatrix.array,
    phosphate = root.getObjectByName(
      object.name.replace("-attached-bases", "-phosphate-groups"),
    );
  assert.equal(array.constructor, old.constructor);
  assert.equal(array.length, old.length);
  assert(array.every(Number.isFinite), `${context}: finite base matrices`);
  assert(phosphate?.isInstancedMesh && phosphate.count === object.count);
  for (let i = 0; i < object.count; i++) {
    const j = i * 16,
      width = Math.hypot(array[j], array[j + 1], array[j + 2]),
      depth = Math.hypot(array[j + 8], array[j + 9], array[j + 10]);
    for (const k of [3, 7, 11, 15])
      assert.equal(array[j + k], old[j + k], `${context}: affine base matrix`);
    for (const offset of [0, 8])
      assert(
        Math.abs(
          Math.hypot(...array.slice(j + offset, j + offset + 3)) -
            Math.hypot(...old.slice(j + offset, j + offset + 3)),
        ) < 1e-6,
        `${context}: retained base cross-section`,
      );
    const anchorError = Math.hypot(
      ...[0, 1, 2].map(
        (k) =>
          array[j + 12 + k] -
          0.5 * array[j + 4 + k] -
          phosphate.instanceMatrix.array[j + 12 + k],
      ),
    );
    assert(anchorError < 2e-6, `${context}: actual base attachment`);
    if (width > 1e-8 && depth > 1e-8)
      assert(
        Math.hypot(array[j + 4], array[j + 5], array[j + 6]) > 0.05,
        `${context}: visible base keeps physical length`,
      );
    for (const x of [-0.5, 0.5])
      for (const y of [-0.5, 0.5])
        for (const z of [-0.5, 0.5]) {
          const corner = [0, 1, 2].map(
            (k) =>
              array[j + k] * x +
              array[j + 4 + k] * y +
              array[j + 8 + k] * z +
              array[j + 12 + k],
          );
          for (let k = 0; k < 3; k++)
            assert(
              corner[k] >= object.boundingBox.min.getComponent(k) - 1e-6 &&
                corner[k] <= object.boundingBox.max.getComponent(k) + 1e-6,
              `${context}: actual base bounds`,
            );
          assert(
            Math.hypot(
              ...corner.map(
                (value, k) =>
                  value - object.boundingSphere.center.getComponent(k),
              ),
            ) <=
              object.boundingSphere.radius + 1e-6,
            `${context}: actual base sphere`,
          );
        }
  }
  // S04 deliberately changes only these three instance buffers and their
  // bounds. Keep historical primitives/materials/visibility/transforms exact.
  // The mandatory repair-base-continuity regression checks the new motion.
  const saved = array.slice(),
    box = object.boundingBox,
    sphere = object.boundingSphere;
  try {
    array.set(old);
    object.boundingBox = reference.boundingBox;
    object.boundingSphere = reference.boundingSphere;
    return historicalUserDataSnapshot(object, reference);
  } finally {
    array.set(saved);
    object.boundingBox = box;
    object.boundingSphere = sphere;
  }
}
function historicalUserDataSnapshot(root, old) {
  const restored = [];
  const a = [],
    b = [];
  root.traverse((o) => a.push(o));
  old.traverse((o) => b.push(o));
  assert.equal(a.length, b.length);
  try {
    a.forEach((o, i) => {
      if (
        "schematicAssembly" in o.userData &&
        !("schematicAssembly" in b[i].userData)
      ) {
        const kind = o.userData.schematicAssembly;
        assert(
          [
            "nuclease",
            "DNA-polymerase",
            "ligase",
            "ssDNA-binding-domain",
          ].includes(kind),
        );
        assert.equal(o.name, `${kind}-functional-domains`);
        assert.equal(o.userData.domainCount, kind === "nuclease" ? 3 : 5);
      }
      for (const key of ["schematicAssembly", "domainCount"])
        if (!(key in b[i].userData) && key in o.userData) {
          restored.push([o, key, o.userData[key]]);
          delete o.userData[key];
        }
    });
    return subtree(root);
  } finally {
    for (const [o, k, v] of restored) o.userData[k] = v;
  }
}
export function createRefinementComparison(id, model, reference) {
  if (!manifest[id]) return null;
  const spec = manifest[id];
  for (const [side, m] of [
    ["current", model],
    ["reference", reference],
  ])
    assert.deepEqual(
      m.group.children.map((o, i) => [i, o.type, o.name]),
      spec[side],
      `${id}: exhaustive ${side} parent/ordinal/type/name manifest`,
    );
  const categories = spec.current.map(([i]) =>
    id === "osmoticBalance" && i === 1
      ? "added"
      : changed[id].includes(i)
        ? "changed"
        : "unchanged",
  );
  assert.equal(categories.length, model.group.children.length);
  return {
    assert(context) {
      model.group.updateMatrixWorld(true);
      reference.group.updateMatrixWorld(true);
      for (const field of ["position", "quaternion", "scale"])
        assert.deepEqual(
          model.group[field].toArray(),
          reference.group[field].toArray(),
          `${context}: root ${field}`,
        );
      assert.deepEqual(model.camera, reference.camera, `${context}: camera`);
      const access =
        id === "chromatinAccess"
          ? accessArcChecks(model, reference, context, subtree)
          : null;
      const tad =
        id === "tad"
          ? tadArcChecks(
              model,
              reference,
              context,
              subtree,
              tadDeletedSiteSnapshot,
            )
          : null;
      if (id === "bacterialDivision") checkRingLabel(model, reference, context);
      if (id === "osmoticBalance") checkSolutes(model, context);
      if (!tad)
        assert.deepEqual(
          model.group.userData,
          reference.group.userData,
          `${context}: all semantic userData`,
        );
      assert.equal(model.labels.length, reference.labels.length);
      model.labels.forEach((l, i) => {
        const old = reference.labels[i];
        const isContextLabel =
          (id === "chromatinAccess" && i === 4) ||
          (id === "tad" && [0, 5].includes(i));
        assert.deepEqual(
          Object.keys(l).sort(),
          isContextLabel
            ? [...Object.keys(old), "annotationKind"].sort()
            : Object.keys(old).sort(),
          `${context}: label ${i} exact field set`,
        );
        if (isContextLabel)
          assert.equal(
            l.annotationKind,
            "context",
            `${context}: label ${i} has the reviewed context classification`,
          );
        for (const key of Object.keys(old)) {
          const reviewedText =
            id === "dnaRepair" && key === "text"
              ? reviewedRepairLabelText[i]
              : null;
          if (reviewedText) {
            assert.deepEqual(
              old[key],
              reviewedText.before,
              `${context}: exact frozen label ${i} wording`,
            );
            assert.deepEqual(
              l[key],
              reviewedText.after,
              `${context}: exact reviewed label ${i} wording`,
            );
          } else if (!(key === "position" && movedLabels[id].includes(i)))
            assert.deepEqual(l[key], old[key], `${context}: label ${i}/${key}`);
        }
        assert(l.position.every(Number.isFinite));
      });
      function reviewedSnapshot(o, old, i) {
        if (id === "osmoticBalance")
          return soluteSnapshot(o, old, i, context, subtree);
        if (id === "bacterialDivision")
          return ringSnapshot(o, old, i, context, subtree);
        if (id === "dnaRepair")
          return repairBases.has(o.name)
            ? repairBaseSnapshot(o, old, model.group, context)
            : historicalUserDataSnapshot(o, old);
        if (tad) return tad(o, old, i);
        if (access) return access(o, old, i);
        return subtree(o);
      }
      model.group.children.forEach((o, i) => {
        if (categories[i] !== "unchanged") return;
        const j = id === "osmoticBalance" && i > 1 ? i - 1 : i;
        const old = reference.group.children[j];
        assert.deepEqual(
          reviewedSnapshot(o, old, i),
          subtree(old),
          `${context}: retained root ordinal ${i}`,
        );
      });
      // Schematic changed assemblies retain finite physical depth and a real cleft.
      if (id === "dnaRepair")
        for (const i of changed[id]) {
          const o = model.group.children[i],
            n = o.userData.domainCount;
          assert(n >= 4);
          assert(
            o.children[0].position.x < -0.2 && o.children[1].position.x > 0.2,
          );
          assert(
            o.children
              .slice(0, n)
              .every((c) => c.geometry === o.children[0].geometry),
          );
        }
      if (id === "chromatinAccess" || id === "tad") {
        const root = model.group.children[changed[id][0]],
          folds = [];
        root.traverse((o) => {
          if (o.geometry?.type === "DomedFoldGeometry") folds.push(o);
        });
        assert(folds.length >= 1);
        for (const o of folds) {
          const p = o.geometry.attributes.position;
          let min = Infinity,
            max = -Infinity;
          for (let j = 0; j < p.count; j++) {
            min = Math.min(min, p.getZ(j));
            max = Math.max(max, p.getZ(j));
          }
          assert(max - min > 0.15);
        }
      }
      if (id === "osmoticBalance") {
        const rim = model.group.children[1],
          b = rim.geometry.attributes.position.array;
        assert.equal(b.length, rim.userData.boundaryEdges * 18);
        for (let n = 0; n < rim.userData.boundaryEdges; n++)
          for (let a = 0; a < 3; a++) {
            let k = n * 18;
            assert.equal(b[k + a], b[k + 9 + a]);
            assert.equal(b[k + 6 + a], b[k + 12 + a]);
            assert(Math.abs(b[k + 6 + a] - b[k + 3 + a] * 0.935) < 1e-6);
            assert(Math.abs(b[k + 15 + a] - b[k + a] * 0.935) < 1e-6);
          }
      }
    },
  };
}
const canonical = (p) =>
  Object.keys(p)
    .sort()
    .map((k) => [k, p[k]]);
function inventory(model) {
  const refs = [];
  model.group.traverse((o) => {
    refs.push(o, o.geometry, o.material);
    if (Array.isArray(o.material)) refs.push(...o.material);
    for (const a of [
      o.instanceMatrix,
      o.instanceColor,
      o.geometry?.index,
      ...Object.values(o.geometry?.attributes ?? {}),
    ])
      if (a) refs.push(a, a.array, a.array.constructor);
  });
  refs.push(model.materials, ...(model.materials ?? []));
  return refs;
}
export function createCurrentStateGuard(model) {
  const initialCamera = structuredClone(model.camera);
  const initial = inventory(model),
    states = new Map();
  return {
    assert(context) {
      assert.deepEqual(model.camera, initialCamera, `${context}: fixed camera`);
      const now = inventory(model);
      assert.equal(now.length, initial.length, `${context}: resource count`);
      now.forEach((o, i) =>
        assert.equal(o, initial[i], `${context}: resource identity ${i}`),
      );
      model.group.traverse((o) => {
        assert(
          [...o.position, ...o.quaternion, ...o.scale].every(Number.isFinite),
          `${context}: finite transforms`,
        );
        for (const value of [o, o.geometry]) {
          if (value?.boundingBox)
            assert(
              [...value.boundingBox.min, ...value.boundingBox.max].every(
                Number.isFinite,
              ),
              `${context}: finite bounds`,
            );
          if (value?.boundingSphere)
            assert(
              [
                ...value.boundingSphere.center,
                value.boundingSphere.radius,
              ].every(Number.isFinite),
              `${context}: finite sphere`,
            );
        }
        for (const a of [
          o.instanceMatrix,
          o.instanceColor,
          ...Object.values(o.geometry?.attributes ?? {}),
        ])
          if (a)
            assert(a.array.every(Number.isFinite), `${context}: finite buffer`);
      });
    },
    pose(progress, parameters, context) {
      const key = JSON.stringify([progress, canonical(parameters)]),
        snapshot = processCacheSnapshot(model);
      if (states.has(key))
        assert.deepEqual(
          snapshot,
          states.get(key),
          `${context}: whole current repeated state`,
        );
      else states.set(key, snapshot);
      this.assert(context);
      model.update(0.97831, parameters);
      this.assert(context);
      model.update(0.03197, parameters);
      this.assert(context);
      model.update(progress, parameters);
      assert.deepEqual(
        processCacheSnapshot(model),
        snapshot,
        `${context}: whole current reverse seek`,
      );
      this.assert(context);
    },
  };
}
