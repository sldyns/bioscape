import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { THREE } from "../../kit.js";

// A longitudinal cut opens the near side. In the transverse section, angle 0
// is dorsal and π/2 is the far side. All parts share one curved centre line.
const pi = Math.PI;
export const nodes = [-3.66, 0, 3.66];
export const end = 5.64;
const y = (x) => 0.16 * Math.sin(1.23 * x) + 0.11 * Math.cos(0.65 * x);
const z = (x) => 0.16 * Math.sin(0.86 * x);
export const point = (x, height, depth) => [x, y(x) + height, z(x) + depth];
const radial = (x, r, a) => point(x, r * Math.cos(a), -r * Math.sin(a));
const both = { side: THREE.DoubleSide };
const cut = 0.41;

function surface(n, m, sample) {
  const vertices = [],
    faces = [];
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      vertices.push(...sample(i, j));
      if (i && j) {
        const a = i * (m + 1) + j;
        faces.push(a - m - 2, a - 1, a, a, a - m - 1, a - m - 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// Batch each stationary cross-section once, retaining the individual
// lamellae for inspection. The time-varying axoplasmic field stays separate.
function bake(k, parent, start, name) {
  const members = parent.children.slice(start);
  const geometry = members.map((part) => {
    part.updateMatrix();
    const g = part.geometry.clone().applyMatrix4(part.matrix);
    g.deleteAttribute("uv");
    const count = g.getAttribute("position").count;
    const colors = new Float32Array(3 * count);
    for (let i = 0; i < count; i++) part.material.color.toArray(colors, 3 * i);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const merged = mergeGeometries(geometry);
  for (const g of geometry) g.dispose();
  for (const part of members) {
    parent.remove(part);
    if (part.geometry !== k.sphere) part.geometry.dispose();
  }
  const mat = k.material("#ffffff", { ...both, vertexColors: true });
  k.mesh(merged, mat, [0, 0, 0], parent).name = name;
}

function layerProfile(start, stop, level) {
  // Outer turns reach closer to the node. Each terminal loop individually
  // turns down to the axolemma, with room for the next turn below it.
  const r = 0.803 + level * 0.102;
  const left = start === -end ? start : start + 1.1 - level * 0.123;
  const right = stop === end ? stop : stop - 1.1 + level * 0.123;
  const mid = [];
  const count = Math.ceil((right - left - 0.28) * 8);
  for (let i = 0; i <= count; i++) {
    const x = THREE.MathUtils.lerp(left + 0.14, right - 0.14, i / count);
    mid.push([x, r + 0.016 * Math.sin(x * 3.3)]);
  }
  const tip = (x, sign, open) => {
    if (open) return [[x, r + 0.016 * Math.sin(x * 3.3), 0.046, 0]];
    const foot = 0.751;
    return [
      [x, foot, 0.047, (pi / 2) * sign],
      [x, r - 0.045, 0.046, (pi / 2) * sign],
      [x + sign * 0.019, r - 0.012, 0.046, 0.68 * sign],
      [x + sign * 0.059, r + 0.004, 0.046, 0.1 * sign],
    ];
  };
  return [
    ...tip(left, 1, start === -end),
    ...mid,
    ...tip(right, -1, stop === end).reverse(),
  ];
}

function myelin(k, start, stop, index) {
  const sheath = new THREE.Group();
  sheath.name = "myelin segment " + index;
  k.group.add(sheath);
  const edge = k.material("#4d637f", both);
  const planes = [
    "#a2bdd3",
    "#8ba8c4",
    "#9cb8d6",
    "#93afcd",
    "#8ba8c8",
    "#789abf",
  ];
  planes.forEach((color, level) => {
    const first = sheath.children.length;
    const path = layerProfile(start, stop, level);
    const n = path.length - 1;
    const location = (i, t, side) => {
      const [x, r, w = 0.046, tilt = 0] = path[i];
      const radius =
        r +
        Math.cos(tilt) * w * side +
        (0.014 * Math.sin(2 * pi * t * 2 + 3.1 * x) +
          0.01 * Math.cos(6 * pi * t - 1.4 * x)) *
          Math.sin(pi * t);
      // Staggered longitudinal section exposes the compact lamellae.
      const a = cut + 0.025 * Math.sin(x * 2.8) + 0.02 * level;
      return radial(
        x - Math.sin(tilt) * w * side,
        radius,
        t * (pi + 2 * a) - a,
      );
    };
    const skin = k.material(color, both);
    const piece = (geometry, mat, name) => {
      const mesh = k.mesh(geometry, mat, [0, 0, 0], sheath);
      mesh.name = name;
      return mesh;
    };
    for (const side of [-1, 1]) {
      piece(
        surface(n, 36, (i, j) => location(i, j / 36, side)),
        side === 1 ? skin : edge,
        "glial membrane face",
      );
    }
    for (const t of [0, 1]) {
      piece(
        surface(n, 1, (i, j) => location(i, t, 2 * j - 1)),
        k.material(level % 2 ? "#7796b8" : "#adc4da", both),
        "lamella cut edge",
      );
    }
    for (const i of [0, n]) {
      piece(
        surface(1, 36, (s, j) => location(i, j / 36, 2 * s - 1)),
        edge,
        "terminal edge",
      );
      const [x, r] = path[i];
      if (x === -end || x === end) continue;
      const a = cut + 0.025 * Math.sin(x * 2.8) + 0.02 * level;
      const loop = Array.from({ length: 24 }, (_, j) =>
        radial(x, r, (j / 23) * (pi + 2 * a) - a),
      );
      const lip = k.tube(loop, 0.052, skin, sheath, 36);
      lip.name = "paranodal loop";
      for (const p of [loop[0], loop.at(-1)])
        k.ball(p, [0.049, 0.052, 0.051], skin, sheath);
    }
    bake(k, sheath, first, "myelin lamella " + (level + 1));
  });
  return sheath;
}

function axon(k) {
  // The cut membrane is a paired leaflet. Its near edge has slots matching
  // the specific NaV pores through which sodium passes into the axoplasm.
  const initial = k.group.children.length;
  const lipid = k.material("#be8974", both);
  const head = k.material("#e1b18b", both);
  const core = k.material("#bfa28c", both);
  const section = (left, right, a, b, slot = false) => {
    const m = Math.ceil((b - a) * 10);
    const n = Math.ceil((right - left) * 10);
    const at = (i, j, r) =>
      radial(
        THREE.MathUtils.lerp(left, right, i / n),
        r,
        THREE.MathUtils.lerp(a, b, j / m),
      );
    for (const r of [0.603, 0.708])
      k.mesh(
        surface(n, m, (i, j) => at(i, j, r)),
        head,
      );
    for (const j of [0, m]) {
      k.mesh(
        surface(n, 1, (i, s) => at(i, j, 0.603 + s * 0.105)),
        lipid,
      );
      for (const r of [0.603, 0.708]) {
        k.mesh(
          surface(n, 1, (i, s) => at(i, j, r + (s - 0.5) * 0.027)),
          head,
        );
      }
    }
    if (slot || left === -end || right === end) {
      for (const i of [0, n])
        k.mesh(
          surface(1, m, (s, j) => at(i, j, 0.603 + s * 0.105)),
          lipid,
        );
    }
  };
  const limit = pi + cut;
  let last = -end;
  for (const center of nodes) {
    section(last, center - 0.34, -cut, limit);
    section(center - 0.34, center + 0.34, -0.015, pi + 0.015, true);
    last = center + 0.34;
  }
  section(last, end, -cut, limit);
  bake(k, k.group, initial, "paired axolemma with nodal slots");
  // Paired head groups follow the actual cut edge and stop at every pore slot.
  const heads = [];
  for (let i = 0; i <= 155; i++) {
    const x = end * ((2 * i) / 155 - 1);
    if (nodes.some((node) => Math.abs(node - x) < 0.36)) continue;
    for (const r of [0.603, 0.708])
      for (const a of [-cut, limit]) heads.push(radial(x, r, a));
  }
  const headgroups = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    k.material("#ecba90"),
    heads.length,
  );
  const transform = new THREE.Matrix4();
  heads.forEach(([x, h, d], i) =>
    headgroups.setMatrixAt(
      i,
      transform.makeScale(0.033, 0.023, 0.024).setPosition(x, h, d),
    ),
  );
  headgroups.name = "paired axolemma head groups";
  k.group.add(headgroups);
  const rowCount = 192;
  const axial = (i) => end * ((2 * i) / rowCount - 1);
  const wall = surface(rowCount, 40, (i, j) =>
    radial(axial(i), 0.598, (j / 40) * (pi + 2 * cut) - cut),
  );
  k.mesh(wall, core).name = "continuous axoplasm";
  for (const x of [-end, end]) {
    k.mesh(
      surface(1, 40, (s, j) =>
        radial(x, s * 0.598, (j / 40) * (pi + 2 * cut) - cut),
      ),
      core,
    );
    k.mesh(
      surface(1, 6, (s, j) => {
        const v = j / 3 - 1;
        return point(
          x,
          s * v * 0.598 * Math.cos(cut),
          s * (0.598 * Math.sin(cut) + 0.034 * (1 - v * v)),
        );
      }),
      core,
    );
  }
  const field = surface(rowCount, 6, (i, j) => {
    const v = j / 3 - 1;
    return point(
      axial(i),
      v * 0.598 * Math.cos(cut),
      0.598 * Math.sin(cut) + 0.034 * (1 - v * v),
    );
  });
  const color = new THREE.BufferAttribute(
    new Float32Array(field.attributes.position.count * 3),
    3,
  );
  color.setUsage(THREE.DynamicDrawUsage);
  field.setAttribute("color", color);
  k.mesh(field, k.material("#ffffff", { ...both, vertexColors: true })).name =
    "longitudinal current field";
  for (const v of [-1, 1]) {
    for (const [level, width, shade] of [
      [0.423, 0.023, "#ba8f69"],
      [0.361, 0.012, "#c89e78"],
    ]) {
      const points = Array.from({ length: 81 }, (_, i) => {
        const x = axial((i / 80) * rowCount);
        return point(
          x,
          v * level + 0.035 * Math.sin(x * 2.8 + v * level * 6),
          0.278,
        );
      });
      k.tube(points, width, k.material(shade), k.group, 115).name =
        "axonal filament";
    }
  }
  const rest = new THREE.Color("#ebcaa5");
  const current = new THREE.Color("#ea8b30");
  const firing = new THREE.Color("#d34c30");
  const recovering = new THREE.Color("#a18daf");
  const tint = new THREE.Color();
  return function paint(sample) {
    for (let i = 0; i <= rowCount; i++) {
      const { spread, active, recovery } = sample(axial(i));
      tint
        .copy(rest)
        .lerp(current, spread)
        .lerp(firing, active)
        .lerp(recovering, recovery);
      for (let j = 0; j <= 6; j++) {
        const s = 1 - 0.18 * Math.abs(j / 3 - 1);
        color.setXYZ(i * 7 + j, s * tint.r, s * tint.g, s * tint.b);
      }
    }
    color.needsUpdate = true;
  };
}

export function anatomy(k) {
  const paint = axon(k);
  const limits = [-end, ...nodes, end];
  const sheaths = limits
    .slice(1)
    .map((stop, i) => myelin(k, limits[i], stop, i));
  return { paint, firstInternode: sheaths[1] };
}
