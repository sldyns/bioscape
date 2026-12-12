import * as THREE from "three";
const TAU = Math.PI * 2;
function bodyParts(id) {
  const g = new THREE.Group(),
    sphere = new THREE.SphereGeometry(1, 24, 16),
    materials = new Map();
  function add(geo, color) {
    if (!materials.has(color))
      materials.set(
        color,
        new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.62,
          clearcoat: 0.12,
          side: THREE.DoubleSide,
        }),
      );
    const m = new THREE.Mesh(geo, materials.get(color));
    m.userData.hitId = id;
    g.add(m);
    return m;
  }
  function ball(p, s, color) {
    const m = add(sphere, color);
    m.position.set(...p);
    m.scale.set(...s);
    return m;
  }
  function tube(points, r, color, steps = Math.max(32, points.length * 2)) {
    return add(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        steps,
        r,
        8,
      ),
      color,
    );
  }
  return { g, add, ball, tube };
}
export function poreComplex() {
  const { g, add, ball, tube } = bodyParts("nuclearPores");
  function ring(r, y, t, color) {
    const geo = new THREE.TorusGeometry(r, t, 8, 162);
    geo.rotateX(Math.PI / 2);
    geo.translate(0, y, 0);
    add(geo, color);
  }
  // Eight repeated spokes support the cytoplasmic, inner and nuclear rings.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const spoke = (r, y, angle = a) => [
      Math.cos(angle) * r,
      y,
      Math.sin(angle) * r,
    ];
    for (const y of [-0.28, 0, 0.28]) {
      const m = ball(
        spoke(0.7, y),
        [0.22, 0.115, 0.18],
        y === 0 ? "#9c8fb7" : "#b49dc5",
      );
      m.rotation.y = -a;
      tube(
        [spoke(0.49, y), spoke(0.72, y), spoke(0.89, y)],
        0.055,
        "#c6b3d3",
        1,
      );
    }
    tube(
      [spoke(0.72, -0.29), spoke(0.79, 0), spoke(0.72, 0.29)],
      0.062,
      "#a28bb9",
    );
    tube(
      [
        spoke(0.72, 0.34),
        spoke(0.84, 0.6, a + 0.09),
        spoke(0.99, 0.83 + (i % 3) * 0.055, a + 0.18),
      ],
      0.024,
      "#c5b5d0",
    );
    tube(
      [spoke(0.7, -0.34), spoke(0.5, -0.73), spoke(0.29, -1.02)],
      0.022,
      "#a891bc",
    );
    // Flexible FG-rich domains indicate a selective barrier, not an empty lumen.
    const pts = [];
    for (let j = 0; j <= 24; j++) {
      const t = j / 24,
        r = 0.52 * (1 - t) + 0.055;
      pts.push(spoke(r, Math.sin(t * TAU + i) * 0.11, a + t * 2.3));
    }
    tube(pts, 0.012, "#c8a9be");
  }
  ring(0.72, 0.28, 0.042, "#b29cc6");
  ring(0.72, -0.28, 0.042, "#b29cc6");
  ring(0.29, -1.02, 0.025, "#a891bc");
  g.rotation.set(0.6, -0.12, 0);
  g.userData.landmarks = [
    {
      zh: "细胞质侧纤丝",
      en: "Cytoplasmic filaments",
      position: [0.897, 0.708, 0.145],
    },
    {
      zh: "选择性屏障",
      en: "Selective barrier",
      position: [0.015, 0.062, 0.078],
    },
    {
      zh: "核篮 · 核质侧",
      en: "Nuclear basket",
      position: [0.353, -0.916, 0.017],
    },
  ];
  return g;
}
export function nucleolarBody() {
  const { g, add, ball, tube } = bodyParts("nucleolus");
  // Exposed volume is a molecular condensate; no enclosing membrane is drawn.
  const field = new THREE.SphereGeometry(
    1,
    64,
    40,
    0,
    TAU,
    0.97,
    Math.PI - 0.97,
  );
  field.rotateX(Math.PI / 2);
  const body = add(field, "#b19bbc");
  body.scale.set(1, 0.88, 0.83);
  const capGeo = new THREE.SphereGeometry(1, 64, 28, 0, TAU, 0, 0.97);
  capGeo.rotateX(Math.PI / 2);
  const cap = add(capGeo, "#b19bbc");
  cap.scale.copy(body.scale);
  cap.userData.cap = true;
  const centers = [
    [-0.35, 0.26, 0.29],
    [0.34, 0.1, 0.3],
    [-0.08, -0.36, 0.32],
  ];
  for (const [cx, cy, cz] of centers) {
    ball([cx, cy, cz], [0.145, 0.13, 0.13], "#ded2de");
    for (let k = 0; k < 11; k++) {
      const points = [];
      for (let j = 0; j <= 60; j++) {
        const a = (j / 60) * TAU,
          r = 0.195 + 0.018 * Math.sin(a * 3 + k);
        points.push([
          cx + Math.cos(a) * r,
          cy + Math.sin(a) * r * 0.88,
          cz + (k - 5) * 0.014 + 0.014 * Math.sin(a * 4 + k),
        ]);
      }
      tube(points, 0.012, k % 2 ? "#987aab" : "#a789b6");
    }
  }
  for (let i = 0; i < 530; i++) {
    const z = 1 - (2 * (i + 0.5)) / 530,
      a = i * Math.PI * (3 - Math.sqrt(5)),
      r = Math.sqrt(1 - z * z);
    // Scatter the granules across the ellipsoid with their bases embedded.
    const p = [Math.cos(a) * r * 0.986, Math.sin(a) * r * 0.866, z * 0.816];
    const grain = ball(p, [0.028, 0.024, 0.027], i % 3 ? "#c4afd0" : "#a990b8");
    grain.userData.cap = p[2] > 0.83 * Math.cos(0.97);
  }
  // Granules also occupy the exposed interior, outside fibrillar domains.
  for (let i = 0; i < 200; i++) {
    const a = i * 2.3999,
      r = 0.78 * Math.sqrt((i + 0.5) / 200),
      x = Math.cos(a) * r,
      y = Math.sin(a) * r * 0.84;
    if (centers.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 0.26)) continue;
    ball(
      [x, y, 0.28 + 0.06 * Math.sin(i * 1.7)],
      [0.025, 0.022, 0.025],
      i % 2 ? "#c4afce" : "#ae94ba",
    );
  }
  g.userData.landmarks = [
    { zh: "纤维中心", en: "Fibrillar center", position: [-0.35, 0.26, 0.42] },
    {
      zh: "致密纤维组分",
      en: "Dense fibrillar component",
      position: [0.513, 0.104, 0.365],
    },
    {
      zh: "颗粒组分",
      en: "Granular component",
      position: [0.052, 0.573, 0.314],
    },
  ];
  return g;
}
