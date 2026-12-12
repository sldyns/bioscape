import * as THREE from "three";
function add(g, geo, color, id) {
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.6,
      clearcoat: 0.12,
      side: THREE.DoubleSide,
    }),
  );
  m.userData.hitId = id;
  g.add(m);
  return m;
}
const inner = "innerNuclear",
  outer = "outerNuclear";
const pores = [
  [-0.68, 0.12],
  [0.65, -0.13],
];
function sheet() {
  const shape = new THREE.Shape();
  shape.moveTo(-1.5, -0.83);
  for (const sign of [1, -1]) {
    shape.lineTo(sign * 1.5, -sign * 0.83);
    shape.quadraticCurveTo(sign * 1.63, -sign * 0.83, sign * 1.63, -sign * 0.7);
    shape.lineTo(sign * 1.63, sign * 0.7);
    shape.quadraticCurveTo(sign * 1.63, sign * 0.83, sign * 1.5, sign * 0.83);
  }
  for (const [x, z] of pores) {
    const h = new THREE.Path();
    h.absarc(x, z, 0.215, 0, 2 * Math.PI, true);
    shape.holes.push(h);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelSize: 0.01,
    bevelThickness: 0.008,
    bevelSegments: 2,
    curveSegments: 48,
  });
  return geo.rotateX(Math.PI / 2);
}
export function nuclearDetail(id) {
  if (!["envelope", outer, inner].includes(id)) return null;
  const g = new THREE.Group(),
    membrane = sheet();
  if (id !== inner) {
    add(g, membrane, "#aa91bc", outer).position.y = 0.19;
    // Ribosomes face the cytoplasm; pores are actual openings in both membranes.
    const ribosome = new THREE.SphereGeometry(0.045, 18, 12);
    for (let i = 0; i < 24; i++) {
      const x = -1.38 + (i % 8) * 0.39,
        z = -0.57 + Math.floor(i / 8) * 0.53;
      if (pores.some(([a, b]) => Math.hypot(x - a, z - b) < 0.34)) continue;
      const m = add(g, ribosome, "#c6b58f", outer);
      m.position.set(x, 0.226, z);
      m.scale.set(1, 0.7, 0.85);
    }
  }
  if (id !== outer) {
    add(g, membrane, "#c8b3d7", inner).position.y = -0.19;
    // Lamina is a supporting mesh on the nucleoplasmic surface, interrupted at pores.
    function strand(fixed, half, vertical) {
      const point = (t) =>
        vertical
          ? new THREE.Vector3(fixed, -0.25, t)
          : new THREE.Vector3(t, -0.26, fixed);
      let start = -half;
      function draw(end) {
        const path = new THREE.LineCurve3(point(start), point(end));
        add(
          g,
          new THREE.TubeGeometry(path, 1, 0.009, 8),
          vertical ? "#a394b9" : "#b09dc2",
          inner,
        );
      }
      // Cut each straight run at the exact circle intersections.
      for (const [x, z] of pores) {
        const delta = fixed - (vertical ? x : z);
        if (Math.abs(delta) >= 0.25) continue;
        const offset = Math.sqrt(0.25 ** 2 - delta * delta),
          center = vertical ? z : x;
        draw(center - offset);
        start = center + offset;
      }
      draw(half);
    }
    for (let i = -7; i <= 7; i++) strand(i * 0.2, 0.73, true);
    for (let j = -3; j <= 3; j++) strand(j * 0.21, 1.5, false);
  }
  if (id === "envelope") {
    // Curved annular wall joins outer and inner membranes at the pore rim.
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI;
      pts.push(
        new THREE.Vector2(0.215 - 0.045 * Math.sin(a), 0.19 * Math.cos(a)),
      );
    }
    const geo = new THREE.LatheGeometry(pts, 64);
    for (const [x, z] of pores)
      add(g, geo, "#b49bc7", outer).position.set(x, -0.045 / 2, z);
  }
  g.rotation.set(id === inner ? -0.7 : 0.43, -0.24, -0.055);
  g.userData.landmarks = [
    id === inner
      ? {
          zh: "核周隙侧",
          en: "Perinuclear-space side",
          position: [-1.3, -0.1, 0],
        }
      : { zh: "细胞质侧", en: "Cytoplasmic side", position: [-1.3, 0.42, 0] },
    id === outer
      ? {
          zh: "核周隙侧",
          en: "Perinuclear-space side",
          position: [1.3, 0.1, 0],
        }
      : { zh: "核质侧", en: "Nucleoplasmic side", position: [1.3, -0.45, 0] },
    ...(id === "envelope"
      ? [{ zh: "核周隙", en: "Perinuclear space", position: [1.5, 0, 0.72] }]
      : []),
    ...(id === inner
      ? [
          {
            zh: "核纤层（示意）",
            en: "Nuclear lamina (schematic)",
            position: [0, -0.26, 0.6],
          },
        ]
      : []),
  ];
  return g;
}
