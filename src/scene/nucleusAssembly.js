import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mergeWorldGeometry } from "./mergeWorldGeometry.js";
import { nucleolarBody } from "./nuclearBodies";
const TAU = Math.PI * 2,
  V = (x, y, z) => new THREE.Vector3(x, y, z);
function mesh(g, geo, color, hit, flags = {}) {
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.6,
      side: THREE.DoubleSide,
      clearcoat: 0.12,
    }),
  );
  m.userData = { hitId: hit, ...flags };
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
function tube(points, r, n = 90) {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points),
    n,
    r,
    7,
    false,
  );
}
function combine(g, geos, color, hit, flags) {
  if (!geos.length) return;
  const result = mesh(g, mergeGeometries(geos), color, hit, flags);
  geos.forEach((x) => x.dispose());
  return result;
}
const point = (t, a) =>
  V(Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t));
export function nucleusAssembly() {
  const g = new THREE.Group(),
    dirs = [];
  // Keep whole collars on either side of the section at t = 1.
  for (const [row, t] of [0.55, 1.09, 1.53, 2.02, 2.51].entries()) {
    const count = Math.round(14 * Math.sin(t));
    for (let i = 0; i < count; i++) {
      const angle = ((i + 0.37 * (row % 2)) / count) * TAU;
      dirs.push(point(t, angle));
    }
  }
  const poreAngle = 0.065;
  function crossesPore(direction, margin = 0) {
    return dirs.some(
      (p) => direction.distanceToSquared(p) < (poreAngle + margin) ** 2,
    );
  }
  function perforate(geo) {
    // SphereGeometry's azimuth differs; test directions in Cartesian space.
    const position = geo.attributes.position,
      idx = geo.index.array,
      indices = [];
    const a = V(),
      b = V(),
      c = V();
    for (let i = 0; i < idx.length; i += 3) {
      a.fromBufferAttribute(position, idx[i]);
      b.fromBufferAttribute(position, idx[i + 1]);
      c.fromBufferAttribute(position, idx[i + 2]);
      if (!crossesPore(a.add(b).add(c).normalize()))
        indices.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    return indices;
  }
  for (const front of [false, true]) {
    const start = front ? 0 : 1,
      end = front ? 1 : Math.PI;
    let indices;
    for (const [r, color] of [
      [0.98, "#aa90bf"],
      [0.932, "#ccb7da"],
    ]) {
      const geo = new THREE.SphereGeometry(
        r,
        256,
        128,
        0,
        TAU,
        start,
        end - start,
      );
      geo.rotateX(Math.PI / 2);
      // Use identical cuts on both surfaces and retain the smooth ellipsoid normals at the rim.
      indices ??= perforate(geo);
      geo.setIndex(indices);
      geo.scale(1, 1, 0.87);
      mesh(g, geo, color, "envelope", { cap: front });
    }
  }
  const edge = new THREE.TorusGeometry(0.956 * Math.sin(1), 0.024, 7, 180);
  edge.translate(0, 0, 0.956 * 0.87 * Math.cos(1));
  mesh(g, edge, "#c6aed6", "envelope", { cutOnly: true });
  const bodyPores = [],
    capPores = [],
    joinBody = [],
    joinCap = [];
  for (let i = 0; i < dirs.length; i++) {
    const dir = dirs[i],
      cap = dir.z > Math.cos(1),
      q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir),
      // Build on the original sphere, then apply the same flattening as the
      // envelope. Otherwise collars tilt away from the membrane near the poles.
      origin = dir.clone().multiplyScalar(0.956 * Math.cos(poreAngle));
    const conform = (geo) => {
      geo.applyQuaternion(q);
      geo.translate(...origin.toArray());
      geo.scale(1, 1, 0.87);
      return geo;
    };
    const geo = new THREE.CylinderGeometry(
      0.98 * Math.sin(poreAngle),
      0.932 * Math.sin(poreAngle),
      0.048 * Math.cos(poreAngle),
      32,
      1,
      true,
    );
    geo.rotateX(Math.PI / 2);
    (cap ? joinCap : joinBody).push(conform(geo));
    const pieces = cap ? capPores : bodyPores;
    for (const radius of [0.932, 0.98]) {
      const ringRadius = radius * Math.sin(poreAngle),
        depth = (radius - 0.956) * Math.cos(poreAngle);
      const ring = new THREE.TorusGeometry(ringRadius, 0.009, 6, 32);
      ring.translate(0, 0, depth);
      pieces.push(conform(ring));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU,
          head = new THREE.SphereGeometry(0.014, 10, 8);
        head.translate(
          Math.cos(a) * ringRadius,
          Math.sin(a) * ringRadius,
          depth,
        );
        pieces.push(conform(head));
      }
    }
    // A few fine strands indicate selective pore contents without painting a solid hole.
    for (let k = 0; k < 3; k++) {
      const y = (k - 1) * 0.015,
        x = Math.sqrt((0.956 * Math.sin(poreAngle)) ** 2 - y * y);
      const line = [
        V(-x, y, 0),
        V(0, 0.008 * Math.sin(i + k), 0.008),
        V(x, -y, 0),
      ];
      pieces.push(conform(tube(line, 0.003, 12)));
    }
  }
  combine(g, joinBody, "#b9a1cc", "envelope");
  combine(g, joinCap, "#b9a1cc", "envelope", { cap: true });
  combine(g, bodyPores, "#947aac", "nuclearPores");
  combine(g, capPores, "#947aac", "nuclearPores", { cap: true });
  // Keep the lamina on the nucleoplasmic face, with real gaps at each pore.
  const lamina = [],
    inner = V(0.918, 0.918, 0.918 * 0.87);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    let pts = [];
    const flush = () => {
      if (pts.length > 1)
        lamina.push(tube(pts, 0.003, Math.max(8, Math.ceil(pts.length / 3))));
      pts = [];
    };
    for (let j = 0; j <= 180; j++) {
      const t = 1.05 + (j / 180) * 1.85,
        direction = point(t, a);
      if (crossesPore(direction, 0.009)) flush();
      else pts.push(direction.multiply(inner));
    }
    flush();
  }
  combine(g, lamina, "#ae99bf", "envelope");
  // Coherent loops show variable compaction; central space is reserved for the nucleolus.
  const center = V(0.08, -0.1, 0.25);
  const coils = [],
    beads = [];
  for (let k = 0; k < 9; k++) {
    const paths = [];
    for (let i = 0; i <= 170; i++) {
      const t = i / 170,
        a = t * TAU * 1.6 + k * 0.68;
      const r = 0.45 + 0.13 * Math.sin(t * TAU * 2 + k * 0.9);
      const p = V(Math.cos(a) * r, Math.sin(a) * r, (t - 0.5) * 0.82);
      p.x += 0.1 * Math.sin(t * TAU * 3 + k);
      p.y += 0.07 * Math.cos(t * TAU * 4 + k);
      if (p.distanceToSquared(center) < 0.34 ** 2)
        p.sub(center).setLength(0.34).add(center);
      paths.push(p);
      if (i % 7 === 0) {
        const b = new THREE.SphereGeometry(0.013, 8, 6);
        b.translate(...p.toArray());
        beads.push(b);
      }
    }
    coils.push(tube(paths, 0.0075, 240));
  }
  combine(g, coils, "#a88bbc", "chromatin");
  combine(g, beads, "#bda2ce", "chromatin");
  const body = nucleolarBody();
  body.scale.setScalar(0.3);
  body.position.copy(center);
  body.updateMatrixWorld(true);
  const bins = new Map();
  body.traverse((o) => {
    if (!o.isMesh) return;
    const key = o.material.color.getHexString() + !!o.userData.cap;
    if (!bins.has(key))
      bins.set(key, {
        color: o.material.color,
        cap: !!o.userData.cap,
        meshes: [],
      });
    bins.get(key).meshes.push(o);
  });
  for (const { color, cap, meshes } of bins.values())
    mesh(g, mergeWorldGeometry(meshes), color, "nucleolus", { cap });
  body.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return g;
}
