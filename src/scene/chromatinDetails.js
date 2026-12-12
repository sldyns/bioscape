import * as THREE from "three";
const TAU = Math.PI * 2;
const backbone = ["#708ea3", "#b29cc3"];
const histoneColors = ["#a58bbc", "#c4a2ad", "#849db3", "#b8b097"];
function mesh(g, geometry, color, id) {
  const m = new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, clearcoat: 0.16 }),
  );
  m.userData.hitId = id;
  g.add(m);
  return m;
}
function tube(g, points, r, color, id) {
  const c = new THREE.CatmullRomCurve3(points);
  return mesh(
    g,
    new THREE.TubeGeometry(c, Math.max(32, points.length * 2), r, 8, false),
    color,
    id,
  );
}
function sphere(g, p, s, color, id) {
  const m = mesh(g, new THREE.SphereGeometry(1, 24, 16), color, id);
  m.position.copy(p);
  m.scale.set(...s);
  return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function bond(g, a, b, r, color, id) {
  const delta = b.clone().sub(a);
  const m = mesh(
    g,
    new THREE.CylinderGeometry(r, r, delta.length(), 8),
    color,
    id,
  );
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize());
}
function core(g, hit = "histones") {
  const lobes = [];
  for (let i = 0; i < 8; i++) {
    const a = ((i % 4) * TAU) / 4 + (i < 4 ? 0 : 0.36),
      y = i < 4 ? -0.19 : 0.19;
    const p = V(Math.cos(a) * 0.32, y, Math.sin(a) * 0.32);
    const m = sphere(g, p, [0.29, 0.26, 0.31], histoneColors[i % 4], hit);
    m.rotation.y = -a;
    lobes.push(m);
    const sign = i < 4 ? -1 : 1;
    const q = p.clone().multiplyScalar(1.15);
    q.y += sign * 0.2;
    tube(
      g,
      [
        p,
        q,
        V(q.x * 1.55, q.y + sign * 0.16, q.z * 1.42),
        V(q.x * 1.6 + 0.08, q.y + sign * 0.26, q.z * 1.5 - 0.07),
      ],
      0.012,
      histoneColors[i % 4],
      hit,
    );
  }
  return lobes;
}
// The superhelix is left-handed; the local DNA double helix is right-handed.
function wrappedPaths() {
  const paths = [[], []];
  for (let i = 0; i <= 300; i++) {
    const t = i / 300,
      a = t * TAU * 1.7,
      theta = t * TAU * 14;
    const center = V(Math.cos(a) * 0.77, -0.47 + t * 0.94, Math.sin(a) * 0.77);
    const radial = V(Math.cos(a), 0, Math.sin(a));
    const tangent = V(
      -Math.sin(a) * 0.77 * TAU * 1.7,
      0.94,
      Math.cos(a) * 0.77 * TAU * 1.7,
    ).normalize();
    const binormal = tangent.clone().cross(radial).normalize();
    for (let k = 0; k < 2; k++) {
      const phase = theta + k * 2.35;
      paths[k].push(
        center
          .clone()
          .addScaledVector(radial, 0.044 * Math.cos(phase))
          .addScaledVector(binormal, 0.044 * Math.sin(phase)),
      );
    }
  }
  return paths;
}
function wrappedUnit(g, unitHit) {
  core(g, unitHit);
  const paths = wrappedPaths();
  paths.forEach((pts, k) => tube(g, pts, 0.019, backbone[k], unitHit || "dna"));
  if (!unitHit)
    for (let i = 0; i < paths[0].length; i += 3) {
      const a = paths[0][i],
        b = paths[1][i];
      bond(g, a, b, 0.009, "#c4bbc9", "dna");
    }
  return paths;
}
function link(g, previous, next, count = 100, turns = 4) {
  // Transport one cross-section along the connector. Independent splines can
  // pull the two strands apart or let one pass through the other on bends.
  const center = (unit, i) => unit[0].at(i).clone().lerp(unit[1].at(i), 0.5);
  const start = center(previous, -1),
    end = center(next, 0);
  const from = previous[0].at(-1).clone().sub(start),
    to = next[0][0].clone().sub(end);
  const handle = Math.min(0.35, start.distanceTo(end) * 0.32);
  const curve = new THREE.CubicBezierCurve3(
    start,
    center(previous, -2)
      .sub(start)
      .projectOnPlane(from)
      .setLength(-handle)
      .add(start),
    center(next, 1).sub(end).projectOnPlane(to).setLength(-handle).add(end),
    end,
  );
  const { normals, binormals } = curve.computeFrenetFrames(count);
  const phase = (v, i) => Math.atan2(v.dot(binormals[i]), v.dot(normals[i]));
  const initial = phase(from, 0),
    sweep = turns * TAU + phase(to, count) - initial,
    radius = from.length();
  const paths = [[], []];
  curve.getSpacedPoints(count).forEach((p, i) => {
    const a = initial + (sweep * i) / count;
    const delta = normals[i]
      .multiplyScalar(radius * Math.cos(a))
      .addScaledVector(binormals[i], radius * Math.sin(a));
    paths[0].push(p.clone().add(delta));
    paths[1].push(p.sub(delta));
  });
  paths.forEach((pts, k) => {
    pts[0] = previous[k].at(-1);
    pts[count] = next[k][0];
    pts[1] = pts[0].clone().lerp(previous[k].at(-2), -1);
    pts[count - 1] = pts[count].clone().lerp(next[k][1], -1);
    tube(g, pts, Math.max(0.01, radius * 0.47), backbone[k], "dna");
  });
}
function connect(g, units) {
  for (let i = 0; i < units.length - 1; i++) link(g, units[i], units[i + 1]);
  // Continue the same coupled duplex through the two shorter terminal runs.
  for (const first of [true, false]) {
    const unit = first ? units[0] : units.at(-1);
    const offset =
      units.length === 1
        ? first
          ? V(0, -0.08, -0.65)
          : V(0.64, 0.08, -0.2)
        : first
          ? V(-0.3, -0.28, 0)
          : V(-0.34, -0.24, -0.28);
    const free = unit.map((path) => {
      const p = path
          .at(first ? 0 : -1)
          .clone()
          .add(offset),
        tangent = p.clone().addScaledVector(offset, 0.065);
      return first ? [tangent, p] : [p, tangent];
    });
    if (first) link(g, free, unit, 15, 1);
    else link(g, unit, free, 15, 1);
  }
}
function chromatin(g) {
  const centers = [
    [-1.7, 0.92, -0.12],
    [-0.55, 1.12, 0.2],
    [0.67, 0.95, -0.05],
    [1.6, 0.1, 0.08],
    [0.65, -0.7, 0.26],
    [-0.56, -0.65, -0.08],
    [-1.6, -1.2, 0.1],
  ];
  const template = new THREE.Group(),
    paths = wrappedUnit(template, "nucleosome");
  const units = centers.map((p, i) => {
    const unit = i ? template.clone() : template;
    g.add(unit);
    unit.position.set(...p);
    unit.scale.setScalar(0.42);
    unit.rotation.set(
      0.13 * Math.sin(i * 1.3),
      -0.32 + i * 0.42,
      0.15 * Math.cos(i),
    );
    unit.updateMatrix();
    return paths.map((path) =>
      [path[0], path[1], path.at(-2), path.at(-1)].map((point) =>
        point.clone().applyMatrix4(unit.matrix),
      ),
    );
  });
  connect(g, units);
  g.rotation.x = 0.12;
  // Local centroids of front-facing triangles in this fixed pose. A shared
  // vertex can fall between adjacent faces under a head-on pick.
  g.userData.partAnchors = {
    nucleosome: [1.5269564, 0.0691835, 0.3235975],
    dna: [-0.2269575, 0.9766383, 0.1475455],
  };
}
function nucleosome(g) {
  connect(g, [wrappedUnit(g)]);
  g.rotation.set(0.36, -0.3, 0.1);
  // Local centroids of front-facing triangles in this fixed pose. A shared
  // vertex can fall between adjacent faces under a head-on pick.
  g.userData.partAnchors = {
    histones: [-0.0109145, 0.2732396, 0.5595587],
    dna: [0.1793068, 0.2136348, 0.8099048],
  };
}
function dna(g) {
  const paths = [[], []],
    turns = 3.05,
    height = 3.55;
  const point = (t, k) => {
    const a = t * TAU * turns + k * 2.35;
    return V(Math.cos(a) * 0.47, (t - 0.5) * height, -Math.sin(a) * 0.47);
  };
  for (let i = 0; i <= 300; i++)
    for (let k = 0; k < 2; k++) paths[k].push(point(i / 300, k));
  paths.forEach((p, k) => tube(g, p, 0.036, backbone[k], "dna"));
  const pairs = [
    ["#b1a27a", "#cba99e"],
    ["#87aaa5", "#9aa9c1"],
  ];
  for (let i = 0; i < 33; i++) {
    const t = 0.015 + (i / 32) * 0.97,
      a = point(t, 0),
      b = point(t, 1),
      mid = a.clone().add(b).multiplyScalar(0.5);
    bond(g, a, mid, 0.022, pairs[i % 2][0], "dna");
    bond(g, mid, b, 0.022, pairs[i % 2][1], "dna");
    for (let k = 0; k < 2; k++)
      sphere(g, point(t, k), [0.049, 0.049, 0.049], backbone[k], "dna");
  }
  g.userData.landmarks = [
    { zh: "5′", en: "5′", position: point(0, 0).toArray() },
    { zh: "3′", en: "3′", position: point(1, 0).toArray() },
    { zh: "3′", en: "3′", position: point(0, 1).toArray() },
    { zh: "5′", en: "5′", position: point(1, 1).toArray() },
  ];
}
export function chromatinDetail(id) {
  if (!["chromatin", "nucleosome", "histones", "dna"].includes(id)) return null;
  const g = new THREE.Group();
  if (id === "chromatin") chromatin(g);
  if (id === "nucleosome") nucleosome(g);
  if (id === "histones") {
    const lobes = core(g);
    g.rotation.set(0.28, -0.3, 0.1);
    g.userData.landmarks = ["H2A × 2", "H2B × 2", "H3 × 2", "H4 × 2"].map(
      (label, i) => ({
        zh: label,
        en: label,
        // The upper lobe's top vertex remains visible for all four colors in
        // the initial view, unlike the old internal equatorial landmarks.
        position: lobes[i + 4].position
          .clone()
          .add(V(0, lobes[i + 4].scale.y, 0))
          .toArray(),
      }),
    );
  }
  if (id === "dna") dna(g);
  return g;
}
