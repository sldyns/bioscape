import { THREE, clamp, ease } from "../../kit.js";
import { end, nodes, point } from "./saltatoryConductionAnatomy.js";

// Normalized teaching time. These envelopes describe the order of events,
// not measured voltages, conduction velocities or channel kinetics.
const activation = [0.1, 0.4, 0.7];
const electric = (age) => ease(age, 0, 0.04) * (1 - ease(age, 0.119, 0.183));

function nodalPores(k, center, index) {
  const cluster = new THREE.Group();
  cluster.name = "nodal NaV cluster " + (index + 1);
  k.group.add(cluster);
  const protein = new THREE.MeshStandardMaterial({
    color: "#75588b",
    roughness: 0.48,
  });
  const collar = k.material("#b79bbc");
  const gate = k.material("#4b365c");
  const marker = k.material("#e27e18", {
    emissive: "#8f3704",
    emissiveIntensity: 0.39,
  });
  const sphere = new THREE.SphereGeometry(1, 14, 10);
  const bundles = new THREE.InstancedMesh(sphere, protein, 16);
  const collars = new THREE.InstancedMesh(sphere, collar, 16);
  bundles.name = "NaV pore domains";
  collars.name = "extracellular collars";
  cluster.add(bundles, collars);
  const domains = [];
  const tmp = new THREE.Object3D();
  const matrix = new THREE.Matrix4();
  const gates = [];
  const sodium = [];
  for (const face of [1, -1]) {
    for (const column of [-1, 1]) {
      const x = center + column * 0.168;
      const pore = new THREE.Group();
      pore.name = "transmembrane NaV pore";
      pore.position.fromArray(point(x, face * 0.664, 0.201));
      pore.rotation.z = face === 1 ? 0 : Math.PI;
      cluster.add(pore);
      // Four domains of one pore-forming chain. The cytoplasmic ends
      // diverge as the gate opens. The polar markers stay in this lumen.
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * (i + 0.5);
        pore.updateMatrix();
        const domain = pore.matrix
          .clone()
          .multiply(new THREE.Matrix4().makeRotationY(a));
        tmp.position.set(0.118, 0.096, 0);
        tmp.scale.set(0.067, 0.062, 0.075);
        tmp.updateMatrix();
        collars.setMatrixAt(
          domains.length,
          matrix.multiplyMatrices(domain, tmp.matrix),
        );
        domains.push(domain);
      }
      const plug = k.ball([0, -0.071, 0], [0.08, 0.026, 0.08], gate, pore);
      plug.name = "cytoplasmic gate";
      gates.push(plug);
      const ion = k.ball([0, 0, 0], 0.061, marker, pore);
      ion.name = "Na+ influx";
      sodium.push(ion);
    }
  }
  // Smaller membrane domains curve around the far side. Use a single
  // instanced mesh for the repeated, non-tracked members of this cluster.
  const rear = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 8),
    protein,
    56,
  );
  rear.name = "additional nodal channels";
  const dummy = new THREE.Object3D();
  let j = 0;
  for (let row = 0; row < 7; row++) {
    const a = ((0.5 + row) * Math.PI) / 7;
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        const x = center + side * 0.155 + 0.074 * Math.cos(angle);
        const v = 0.074 * Math.sin(angle);
        dummy.position.fromArray(
          point(
            x,
            0.657 * Math.cos(a) + v * Math.sin(a),
            -0.657 * Math.sin(a) + v * Math.cos(a),
          ),
        );
        dummy.rotation.x = -a;
        dummy.scale.set(0.052, 0.135, 0.052);
        dummy.updateMatrix();
        rear.setMatrixAt(j++, dummy.matrix);
      }
  }
  cluster.add(rear);
  const rest = new THREE.Color("#644a82");
  const open = new THREE.Color("#b73d23");
  const inactive = new THREE.Color("#473e73");
  return function display(age) {
    const aperture = ease(age, 0, 0.023) * (1 - ease(age, 0.125, 0.15));
    const recovery =
      ease(age, 0.122, 0.172) *
      (1 - ease(age, 0.21, index === 2 ? 0.295 : 0.42));
    tmp.position.set(0.113 + 0.018 * aperture, 0, 0);
    tmp.scale.set(0.059, 0.171, 0.066);
    tmp.rotation.z = 0.04 + aperture * 0.21;
    tmp.updateMatrix();
    domains.forEach((domain, i) =>
      bundles.setMatrixAt(i, matrix.multiplyMatrices(domain, tmp.matrix)),
    );
    bundles.instanceMatrix.needsUpdate = true;
    bundles.computeBoundingBox();
    bundles.computeBoundingSphere();
    for (const plug of gates) {
      plug.visible = aperture < 0.99;
      plug.scale.x = plug.scale.z = 0.08 * (1 - 0.996 * aperture);
    }
    protein.color.copy(rest).lerp(open, aperture).lerp(inactive, recovery);
    protein.emissive.setRGB(
      0.21 * aperture,
      0.024 * aperture,
      0.004 * aperture,
    );
    sodium.forEach((ion, i) => {
      const t =
        (age - 0.005 - (i % 2) * 0.012 - Math.floor(i / 2) * 0.004) / 0.052;
      const f = clamp(t % 1);
      ion.visible = t >= 0 && t < 2;
      ion.position.y = 0.86 - 1.22 * f;
      ion.scale.setScalar(
        Math.max(
          0.0001,
          (0.043 + 0.053 * ease(ion.position.y, 0.18, 0.45)) *
            ease(f, 0, 0.08) *
            (1 - ease(f, 0.92, 1)),
        ),
      );
    });
    return { age, firing: electric(age), open: aperture >= 0.99, recovery };
  };
}

// Direction glyphs lie on the cut face. They depict the forward component
// of axial current, never a string of Na+ ions crossing an internode.
function current(k, start, stop) {
  const shape = new THREE.Shape();
  const outline = [
    [-0.18, -0.073],
    [0.036, -0.073],
    [0.035, -0.155],
    [0.234, 0],
    [0.035, 0.155],
    [0.036, 0.073],
    [-0.18, 0.073],
  ];
  for (const [i, [x, y]] of outline.entries())
    if (!i) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.028,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 3,
  });
  const material = k.material("#82412c");
  const arrows = Array.from({ length: 4 }, () => {
    const a = k.mesh(g, material);
    a.name = "axial current";
    return a;
  });
  return function show(age, loss) {
    const distance = (age - 0.05) / 0.25;
    arrows.forEach((a, i) => {
      const t = distance - i * 0.183;
      const x = start + (stop - start) * clamp(t);
      const opacity =
        ease(t, 0.025, 0.15) *
        (1 - ease(t, 0.85, 0.99)) *
        (loss ? 1 - 0.76 * clamp(t) : 1);
      a.visible = opacity > 0.025;
      a.scale.setScalar(Math.max(0.001, opacity));
      a.position.fromArray(point(x, 0, 0.315));
      a.rotation.z = Math.atan(
        (point(x + 0.05, 0, 0)[1] - point(x - 0.05, 0, 0)[1]) / 0.1,
      );
    });
  };
}

export function drivingSignals(k, paint) {
  const channels = nodes.map((x, i) => nodalPores(k, x, i));
  const arrows = nodes.slice(0, 2).map((x, i) => current(k, x, nodes[i + 1]));
  return function update(progress, loss) {
    const states = channels.map((display, i) =>
      display(loss && i > 0 ? -1 : progress - activation[i]),
    );
    arrows.forEach((show, i) => show(states[i].age, loss));
    paint((x) => {
      let spread = 0,
        active = 0,
        recovery = 0;
      for (let i = 0; i < nodes.length; i++) {
        const dx = x - nodes[i];
        const mask = 1 - ease(Math.abs(dx), 0.24, 0.65);
        const s = states[i];
        active = Math.max(active, s.firing * mask);
        recovery = Math.max(recovery, s.recovery * mask);
        const fraction = dx / ((nodes[i + 1] ?? end) - nodes[i]);
        if (fraction >= 0 && fraction <= 1.17) {
          const lag = s.age - (0.02 + (i === 2 ? 0.077 : 0.213) * fraction);
          const response =
            ease(lag, 0, 0.058) * (1 - ease(lag, 0.11, loss ? 0.26 : 0.19));
          spread = Math.max(
            spread,
            response *
              (1 - ease(fraction, 1, 1.17)) *
              (loss ? Math.exp(-1.93 * fraction) : 1 - 0.22 * fraction),
          );
        }
      }
      // An incoming impulse charges the first node from the cut end.
      if (x < nodes[0]) {
        const lag = progress - (0.065 * (x + end)) / (nodes[0] + end);
        spread = ease(lag, 0, 0.045) * (1 - ease(lag, 0.082, 0.144));
      }
      return { spread, active, recovery };
    });
    return states;
  };
}
