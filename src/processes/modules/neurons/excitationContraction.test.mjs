import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Box3, Vector3 } from "three";
import process from "./excitationContractionProcess.js";
import { gateZ, pumpX, releaseY } from "./excitationContractionGeometry.js";

const make = () => process.create({ rootId: "muscleFibre" });
function all(group, name) {
  const objects = [];
  group.traverse((o) => {
    if (!name || o.name === name) objects.push(o);
  });
  return objects;
}
const inventory = (group) =>
  all(group).map((o) => [o.uuid, o.geometry?.uuid, o.material?.uuid]);
function fingerprint(model) {
  const h = createHash("sha256"),
    seen = new Set();
  model.group.updateMatrixWorld(true);
  model.group.traverse((o) => {
    h.update(
      JSON.stringify([
        o.visible,
        o.matrixWorld.elements,
        o.material?.color?.getHex(),
      ]),
    );
    for (const a of [
      ...Object.values(o.geometry?.attributes ?? {}),
      o.instanceMatrix,
      o.instanceColor,
    ]) {
      if (!a || seen.has(a.array)) continue;
      seen.add(a.array);
      assert.ok(a.array.every(Number.isFinite), o.name);
      h.update(
        Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength),
      );
    }
  });
  h.update(JSON.stringify(model.labels));
  return h.digest("hex");
}
test("Bilingual stages, sources and dedicated schematic and native previews", () => {
  const localized = [
    process.title,
    process.intro,
    ...process.stages.flatMap((s) => [s.title, s.description]),
    ...process.legend.map((item) => item.text),
    ...process.controls.flatMap((c) => [
      c.label,
      ...c.options.map((o) => o.label),
    ]),
  ];
  localized.forEach((text) => assert.ok(text.zh && text.en));
  assert.deepEqual(
    process.stages.map((s) => s.at),
    [0, 0.16, 0.31, 0.47, 0.66, 0.82],
  );
  assert.ok(
    process.sources.every(
      (s) => s.title && new URL(s.url).protocol === "https:",
    ),
  );
  const dir = new URL(
    "../../../../public/process-thumbnails/",
    import.meta.url,
  );
  const svg = readFileSync(new URL("excitationContraction.svg", dir), "utf8");
  assert.match(svg, /viewBox="0 0 320 320"/);
  assert.doesNotMatch(svg, /<(text|image|script)\b/i);
  assert.ok(existsSync(new URL("rendered/excitationContraction.webp", dir)));
});
test("Absolute seeks restore poses, voltage colours, labels and buffer identity", () => {
  const m = make(),
    baseline = inventory(m.group);
  const sample = (p, params) => {
    m.update(p, params);
    assert.deepEqual(inventory(m.group), baseline);
    const extent = new Box3()
      .setFromObject(m.group, true)
      .getSize(new Vector3());
    assert.ok(
      extent.toArray().every(Number.isFinite) &&
        Math.max(...extent.toArray()) < 20 &&
        extent.x > 2,
    );
    for (const label of m.labels)
      assert.ok(
        label.text.zh && label.text.en && label.position.every(Number.isFinite),
      );
    return fingerprint(m);
  };
  const poses = [
    0, 0.085, 0.25, 0.35, 0.446, 0.57, 0.637, 0.7, 0.78, 0.82, 0.94, 1,
  ];
  const hashes = poses.map((p) => sample(p));
  assert.ok(new Set(hashes).size >= 10);
  for (let i = poses.length - 1; i >= 0; i--)
    assert.equal(sample(poses[i], { excitation: "pulse" }), hashes[i]);
  assert.equal(sample(NaN), hashes[0]);
  assert.equal(sample(-1), hashes[0]);
  assert.equal(sample(2), hashes.at(-1));
  for (const p of [0, 0.35, 0.58, 0.68, 0.89, 1])
    assert.equal(sample(p, { excitation: "rest" }), hashes[0]);
});
test("The wave moves along a continuous membrane before reaching the voltage sensors", () => {
  const model = make();
  const { position, color } = model.group.getObjectByName(
    "Extracellular leaflet",
  ).geometry.attributes;
  const surface = [],
    tubule = [];
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > 2.58 && Math.abs(position.getX(i)) > 3.5)
      surface.push(i);
    if (Math.abs(position.getY(i) - releaseY) < 0.06) tubule.push(i);
  }
  const left = surface.find((i) => position.getX(i) < 0),
    right = surface.find((i) => position.getX(i) > 0);
  const rest = color.getZ(tubule[0]);
  model.update(0.08);
  assert.ok(color.getZ(left) < rest);
  assert.equal(color.getZ(right), rest);
  assert.equal(color.getZ(tubule[0]), rest);
  assert.equal(model.group.userData.voltageSensor, 0);
  model.update(0.28);
  assert.ok(color.getZ(right) < rest && color.getZ(tubule[0]) < rest);
  assert.equal(model.group.userData.voltageSensor, 1);
  model.update(0.57);
  for (const i of [...surface, ...tubule]) assert.equal(color.getZ(i), rest);
});
test("Triad gate precedes binding, sliding and ATP-dependent reuptake", () => {
  const m = make(),
    state = m.group.userData;
  const discs = all(m.group, "Z disc"),
    world = (o) => o.getWorldPosition(new Vector3());
  const distance = () => world(discs[0]).distanceTo(world(discs[1]));
  const length = distance();
  assert.equal(all(m.group, "CaV1.1 voltage sensor").length, 8);
  assert.equal(all(m.group, "RyR1 subunit").length, 8);
  assert.equal(all(m.group, "SERCA uptake pump").length, 2);
  assert.equal(state.extracellularCalciumTrigger, false);
  m.update(0.248);
  assert.ok(state.voltageSensor > 0 && state.ryr1Opening === 0);
  m.update(0.357);
  assert.ok(state.ryr1Opening === 1 && state.calciumInSR < 12);
  assert.equal(state.calciumOnTroponin, 0);
  assert.equal(distance(), length);
  m.update(0.553);
  assert.equal(state.ryr1Opening, 0);
  assert.equal(state.calciumOnTroponin, 8);
  assert.equal(state.bindingSitesExposed, true);
  const heads = all(m.group, "Myosin head");
  m.update(0.566);
  const start = heads.map(world);
  m.update(0.68);
  assert.ok(state.crossBridgesAttached && distance() < length);
  heads.forEach((head, i) =>
    assert.ok(
      Math.abs(
        Math.abs(start[i].x - world(head).x) - (length - distance()) / 2,
      ) < 1e-8,
    ),
  );
  m.update(0.695);
  assert.equal(state.calciumInSERCA, 4);
  m.update(0.85);
  assert.equal(state.calciumOnTroponin, 0);
  assert.equal(state.crossBridgesAttached, false);
  m.update(1);
  assert.equal(state.calciumInSR, 12);
  assert.equal(distance(), length);
  assert.equal(m.group.userData, state);
});
test("Every tracer passes through RyR1 then SERCA, stays out of the T-tubule and clears its neighbours", () => {
  const m = make(),
    ions = all(m.group, "Transported Ca²⁺");
  const released = new Set(),
    returned = new Set();
  assert.equal(ions.length, 12);
  for (let f = 0; f <= 1000; f++) {
    m.update(f / 1000);
    for (const [i, ion] of ions.entries()) {
      const { x, y, z } = ion.position;
      assert.ok(Math.abs(x) > 0.5);
      if (Math.abs(Math.abs(x) - 1.2) < 0.06 && Math.abs(z - gateZ) < 0.001) {
        assert.equal(y, releaseY);
        assert.equal(m.group.userData.ryr1Opening, 1);
        released.add(i);
      }
      if (Math.abs(y - 0.085) < 0.055 && Math.abs(z - gateZ) < 0.001) {
        assert.ok(released.has(i));
        assert.ok(Math.abs(Math.abs(x) - pumpX) < 0.06);
        assert.ok(m.group.userData.calciumInSERCA > 0);
        returned.add(i);
      }
      for (let j = 0; j < i; j++)
        assert.ok(
          ion.position.distanceTo(ions[j].position) >
            ion.scale.x + ions[j].scale.x,
        );
    }
  }
  assert.equal(released.size, 12);
  assert.equal(returned.size, 12);
});
