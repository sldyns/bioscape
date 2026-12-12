import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Box3, Color, Raycaster, Vector3 } from "three";
import { resolveStageCopy } from "../../stageCopy.js";
import process from "./saltatoryConductionProcess.js";
import { nodes, point } from "./saltatoryConductionAnatomy.js";

function setup() {
  const model = process.create({ rootId: "neuron" });
  const find = (name) => model.group.getObjectByName(name);
  const pose = (progress, myelin = "intact") => {
    model.update(progress, { myelin });
    model.group.updateMatrixWorld(true);
  };
  pose(0);
  return { model, find, pose };
}

test("all seven chapters have distinct bilingual copy for both conditions and local art", () => {
  assert.equal(process.stages.length, 7);
  for (const stage of process.stages) {
    const loss = resolveStageCopy(stage, { myelin: "loss" });
    for (const lang of ["zh", "en"])
      for (const property of ["title", "description"]) {
        assert.ok(stage[property][lang]?.trim());
        assert.ok(loss[property][lang]?.trim());
        assert.notEqual(loss[property][lang], stage[property][lang]);
      }
  }
  const thumbnail = new URL(
    "../../../../public/process-thumbnails/",
    import.meta.url,
  );
  assert.match(
    readFileSync(new URL("saltatoryConduction.svg", thumbnail), "utf8"),
    /viewBox="0 0 320 320"/,
  );
  const preview = readFileSync(
    new URL("rendered/saltatoryConduction.webp", thumbnail),
  );
  assert.equal(preview.toString("ascii", 8, 12), "WEBP");
  assert.ok(preview.length > 1000);
});

test("one continuous axoplasm crosses every node; myelin ends in distinct nested loops", () => {
  const { model, find, pose } = setup();
  const field = find("longitudinal current field").geometry;
  const { position } = field.attributes;
  const axoplasm = find("continuous axoplasm");
  const bounds = new Box3().setFromBufferAttribute(
    axoplasm.geometry.attributes.position,
  );
  assert.ok(bounds.min.x < nodes[0] - 1 && bounds.max.x > nodes[2] + 1);
  // Each sampled axial plane must actually be traversed by a triangle.
  const triangles = field.index.array;
  for (let x = -5.4; x < 5.5; x += 0.1) {
    let bridged = false;
    for (let i = 0; i < triangles.length; i += 3) {
      const a = position.getX(triangles[i]),
        b = position.getX(triangles[i + 1]),
        c = position.getX(triangles[i + 2]);
      if (Math.min(a, b, c) <= x && Math.max(a, b, c) >= x) {
        bridged = true;
        break;
      }
    }
    assert.ok(bridged);
  }
  for (let i = 0; i < 4; i++) {
    const sheath = find("myelin segment " + i);
    assert.equal(sheath.children.length, 6);
    let previous;
    for (const lamella of sheath.children) {
      const pos = lamella.geometry.attributes.position;
      const box = new Box3().setFromBufferAttribute(pos);
      if (i > 0) assert.ok(box.min.x > nodes[i - 1] + 0.37);
      if (i < 3) assert.ok(box.max.x < nodes[i] - 0.37);
      // Outer turns reach closer to the node, then meet the same axolemma.
      if (previous && i > 0) assert.ok(box.min.x < previous.min.x - 0.1);
      if (previous && i < 3) assert.ok(box.max.x > previous.max.x + 0.1);
      previous = box;
      let minRadius = Infinity;
      for (let j = 0; j < pos.count; j++) {
        const [, y, z] = point(pos.getX(j), 0, 0);
        minRadius = Math.min(
          minRadius,
          Math.hypot(pos.getY(j) - y, pos.getZ(j) - z),
        );
      }
      assert.ok(minRadius > 0.68 && minRadius < 0.72);
    }
  }
  pose(0.5, "loss");
  for (let i = 0; i < 4; i++)
    assert.equal(find("myelin segment " + i).visible, i !== 1);
  assert.ok(axoplasm.visible && model.group.visible);
});

test("Na⁺ passes inward through an open membrane pore at the firing node alone", () => {
  const { find, pose } = setup();
  const wall = find("paired axolemma with nodal slots");
  for (const [index, t] of [0.1, 0.4, 0.7].entries()) {
    const cluster = find("nodal NaV cluster " + (index + 1));
    const pores = cluster.children.filter(
      (child) => child.name === "transmembrane NaV pore",
    );
    assert.equal(pores.length, 4);
    const solids = [
      wall,
      cluster.getObjectByName("NaV pore domains"),
      cluster.getObjectByName("extracellular collars"),
    ];
    for (const [j, pore] of pores.entries()) {
      const plug = pore.getObjectByName("cytoplasmic gate");
      const ion = pore.getObjectByName("Na+ influx");
      const axis = new Raycaster(
        pore.localToWorld(new Vector3(0, 0.225, 0)),
        new Vector3(0, -1, 0).transformDirection(pore.matrixWorld),
        0,
        0.45,
      );
      pose(t);
      assert.ok(plug.visible && axis.intersectObject(plug).length);
      const offset = (j % 2) * 0.012 + Math.floor(j / 2) * 0.004;
      pose(t + 0.027 + offset);
      assert.ok(ion.visible && ion.position.y > 0.25);
      pose(t + 0.041 + offset);
      assert.ok(
        ion.visible && !plug.visible && Math.abs(ion.position.y) < 0.025,
      );
      assert.equal(axis.intersectObjects(solids, false).length, 0);
      pose(t + 0.051 + offset);
      assert.ok(ion.visible && ion.position.y < -0.18);
      pose(t + 0.18);
      assert.ok(plug.visible && !ion.visible);
    }
    pose(t + 0.078);
    for (let i = 0; i < 3; i++) {
      const gate = find("nodal NaV cluster " + (i + 1)).getObjectByName(
        "cytoplasmic gate",
      );
      assert.equal(gate.visible, i !== index);
    }
  }
});

test("axial current precedes each new spike, and first-internode loss attenuates it", () => {
  const { model, find, pose } = setup();
  const field = find("longitudinal current field").geometry;
  const tint = (x) => {
    let nearest = 3;
    const { position, color } = field.attributes;
    for (let i = 3; i < position.count; i += 7)
      if (Math.abs(position.getX(i) - x) < Math.abs(position.getX(nearest) - x))
        nearest = i;
    return new Color().fromBufferAttribute(color, nearest);
  };
  const arrows = () =>
    model.group.children.filter((m) => m.name === "axial current" && m.visible);
  for (const [i, t] of [0.325, 0.625].entries()) {
    pose(t);
    assert.ok(arrows().length >= 2);
    assert.ok(
      arrows().every(
        (m) => m.position.x > nodes[i] && m.position.x < nodes[i + 1],
      ),
    );
    const x = (nodes[i] + nodes[i + 1]) / 2;
    const spread = tint(x);
    pose(t, "loss");
    assert.ok(tint(x).b > spread.b);
    if (i) assert.equal(arrows().length, 0);
    for (const p of [t + 0.12, t + 0.15, t + 0.18]) {
      pose(p, "loss");
      assert.ok(
        find("nodal NaV cluster " + (i + 2)).getObjectByName("cytoplasmic gate")
          .visible,
      );
      assert.deepEqual(
        model.group.userData.nodes.map((n) => n.fired),
        [true, false, false],
      );
    }
    pose(t + 0.15);
    assert.ok(tint(nodes[i + 1]).g < 0.16);
  }
  pose(0.77, "loss");
  const visibleLabels = () =>
    model.labels
      .filter((item) => item.active !== false)
      .map((item) => item.text.en);
  assert.ok(visibleLabels().includes("Node 2 below threshold"));
  assert.ok(visibleLabels().includes("Node 3 at rest"));
  pose(1);
  assert.ok(!visibleLabels().includes("Node 3 at rest"));
  assert.ok(
    model.group.userData.nodes.every(
      (n) => n.fired && !n.refractory && !n.sodiumOpen,
    ),
  );
  assert.equal(arrows().length, 0);
  for (const x of nodes) assert.ok(tint(x).g > 0.55);
});

test("reverse and cross-condition seeks preserve finite buffers and resource identities", () => {
  const { model, pose } = setup();
  const objects = [];
  model.group.traverse((m) => objects.push([m, m.geometry, m.material]));
  function digest(t, myelin) {
    pose(t, myelin);
    const size = new Box3().setFromObject(model.group).getSize(new Vector3());
    assert.ok(size.length() > 2 && size.length() < 20);
    const hash = createHash("sha256");
    const seen = new Set();
    let i = 0;
    model.group.traverse((m) => {
      const [same, g, mat] = objects[i++];
      assert.equal(m, same);
      assert.equal(m.geometry, g);
      assert.equal(m.material, mat);
      hash.update(
        JSON.stringify([
          m.matrix.elements,
          m.visible,
          mat?.color,
          mat?.emissive,
        ]),
      );
      if (m.instanceMatrix) {
        assert.ok(m.instanceMatrix.array.every(Number.isFinite));
        hash.update(m.instanceMatrix.array);
      }
      if (!g || seen.has(g)) return;
      seen.add(g);
      for (const { array } of Object.values(g.attributes)) {
        assert.ok(array.every(Number.isFinite));
        hash.update(array);
      }
    });
    assert.equal(i, objects.length);
    hash.update(JSON.stringify([model.labels, model.group.userData]));
    return hash.digest("hex");
  }
  const frames = ["intact", "loss"].flatMap((myelin) =>
    process.stages.flatMap((stage, i) => {
      const next = process.stages[i + 1]?.at ?? 1;
      return [stage.at, (next + stage.at) / 2].map((t) => [
        t,
        myelin,
        digest(t, myelin),
      ]);
    }),
  );
  assert.equal(digest(NaN), digest(0));
  assert.equal(digest(-1), digest(0));
  assert.equal(digest(1.5), digest(1));
  for (const [t, myelin, hash] of frames.reverse())
    assert.equal(digest(t, myelin), hash);
});
