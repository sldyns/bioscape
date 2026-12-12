import * as T from "three";

const { sin, cos, PI } = Math;
const TAU = PI * 2;
const V = (...args) => new T.Vector3(...args);
const sides = [-1, 1];

// One material and two small instanced buffers per articulated part. Static
// subunits inherit the pose of the parent, including mirrored Z-disc lattices.
export function makeParts() {
  const sphere = new T.SphereGeometry(1, 12, 8);
  const rod = new T.CylinderGeometry(1, 1, 1, 8);
  const base = new T.MeshStandardMaterial({ roughness: 0.48 });
  const pending = new Map();
  const pose = new T.Object3D(),
    up = V(0, 1, 0);
  function part(parent, name, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function mesh(parent, name, geometry, color, extra = {}) {
    const m = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ color, roughness: 0.5, ...extra }),
    );
    m.name = name;
    parent.add(m);
    return m;
  }
  function add(parent, geometry, color) {
    if (!pending.has(parent)) pending.set(parent, new Map());
    const batches = pending.get(parent);
    if (!batches.has(geometry)) batches.set(geometry, []);
    pose.updateMatrix();
    batches.get(geometry).push([pose.matrix.clone(), new T.Color(color)]);
  }
  function ball(parent, color, x, y, z, a, b = a, c = a, angle = 0) {
    pose.position.set(x, y, z);
    pose.scale.set(a, b, c);
    pose.rotation.set(0, 0, angle);
    add(parent, sphere, color);
  }
  function link(parent, color, a, b, r) {
    const delta = V().subVectors(b, a);
    pose.position.copy(a).lerp(b, 0.5);
    pose.scale.set(r, delta.length(), r);
    pose.quaternion.setFromUnitVectors(up, delta.normalize());
    add(parent, rod, color);
  }
  function finish() {
    for (const [parent, batches] of pending)
      for (const [geometry, items] of batches) {
        const m = new T.InstancedMesh(geometry, base, items.length);
        items.forEach(([matrix, color], i) => {
          m.setMatrixAt(i, matrix);
          m.setColorAt(i, color);
        });
        m.name =
          parent.name + (geometry === sphere ? " · subunits" : " · fibres");
        parent.add(m);
      }
    pending.clear();
  }
  function tube(parent, name, pts, r, color, n = 32, closed = false) {
    return mesh(
      parent,
      name,
      new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed), n, r, 10, closed),
      color,
      { side: T.DoubleSide },
    );
  }
  return { part, mesh, ball, link, tube, finish, sphere };
}

// The two leaflet surfaces turn continuously around the lip of the invagination.
// Their open half-section ends below the triad, where the T-tubule continues.
export function sarcolemma(group, { part, mesh, ball, link, finish }) {
  const g = part(group, "Sarcolemma and T-tubule");
  const palette = [new T.Color("#b37682"), new T.Color("#e5a58b")];
  const depolarized = new T.Color("#ffae19"),
    work = new T.Color();
  const layers = [];
  // One action potential propagates from left to right across the surface.
  // Both edges of the cutaway meet at the same invagination.
  const surfaceDelay = (x) =>
    0.105 + Math.sign(x) * Math.max(0, Math.abs(x) - 0.96) * 0.038;
  for (const facing of sides) {
    const positions = [],
      indices = [],
      times = [];
    const h = facing * 0.077;
    const cols = 40;
    function row(point) {
      const start = times.length;
      for (let i = 0; i <= cols; i++) {
        const a = PI * (0.5 + i / cols);
        const [x, y, z, delay] = point(a);
        positions.push(x, y, z);
        times.push(delay);
        if (start && i) {
          const k = start + i;
          indices.push(k - cols - 2, k - 1, k, k, k - cols - 1, k - cols - 2);
        }
      }
    }
    for (let j = 0; j <= 18; j++) {
      const y = 0.025 + (1.945 * j) / 18;
      row((a) => [
        (0.42 - h) * sin(a),
        y,
        0.14 + (0.42 - h) * cos(a),
        0.152 + 0.073 * (1.97 - y),
      ]);
    }
    for (let j = 1; j <= 10; j++) {
      const t = (j * PI) / 20,
        r = 0.96 - (0.54 + h) * cos(t);
      row((a) => [
        r * sin(a),
        1.97 + (0.54 + h) * sin(t),
        0.14 + r * cos(a),
        0.152 - (0.047 * j) / 10,
      ]);
    }
    // Fan out to a rectangular surface patch without closing the opening.
    for (let j = 1; j <= 18; j++)
      row((a) => {
        const r =
          0.96 +
          ((Math.min(3.57 / Math.abs(sin(a)), 1.48 / Math.abs(cos(a))) - 0.96) *
            j) /
            18;
        return [
          r * sin(a),
          2.51 + h,
          0.14 + r * cos(a),
          surfaceDelay(r * sin(a)),
        ];
      });
    const geo = new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    const color = new T.BufferAttribute(
      new Float32Array(times.length * 3),
      3,
    ).setUsage(T.DynamicDrawUsage);
    geo.setAttribute("color", color);
    geo.computeVertexNormals();
    mesh(
      g,
      facing > 0 ? "Extracellular leaflet" : "Sarcoplasmic leaflet",
      geo,
      "#ffffff",
      { vertexColors: true, side: T.DoubleSide },
    );
    layers.push({ color, times, resting: palette[(facing + 1) / 2] });
  }
  for (const s of sides) {
    function lipid(x, y, dx, dy) {
      for (const f of sides) {
        ball(
          g,
          f === 1 ? "#f4c7aa" : "#b66f81",
          s * (x + dx * 0.078 * f),
          y + dy * 0.078 * f,
          0.145,
          0.045,
        );
        for (const offset of [-0.017, 0.017])
          link(
            g,
            "#da9b87",
            V(s * (x + offset * dy), y - offset * dx, 0.14),
            V(
              s * (x + dx * 0.065 * f + offset * dy),
              y + dy * 0.065 * f - offset * dx,
              0.14,
            ),
            0.011,
          );
      }
    }
    for (let i = 0; i < 27; i++) lipid(0.96 + 0.099 * i, 2.51, 0, 1);
    for (let j = 1; j < 9; j++) {
      const t = (j * PI) / 18;
      lipid(0.96 - 0.54 * sin(t), 1.97 + 0.54 * cos(t), -sin(t), cos(t));
    }
    for (let i = 0; i < 20; i++) lipid(0.42, 1.97 - 0.099 * i, -1, 0);
    for (const x of [1.52, 2.89]) {
      for (let i = 0; i < 5; i++) {
        const a = (TAU * i) / 5;
        ball(
          g,
          "#a06c7b",
          s * x + 0.117 * cos(a),
          2.52,
          -0.47 + 0.117 * sin(a),
          0.076,
          0.207,
          0.08,
          0.09 * s,
        );
      }
    }
  }
  // Propagate the same wave across the exposed headgroups and tails. Their
  // centres stay fixed, so no instance matrices or bounds need rebuilding.
  finish();
  for (const m of g.children) {
    if (!m.isInstancedMesh) continue;
    const color = m.instanceColor.setUsage(T.DynamicDrawUsage);
    const original = color.array.slice();
    const times = [];
    for (let i = 0; i < m.count; i++) {
      const x = Math.abs(m.instanceMatrix.array[16 * i + 12]);
      const y = m.instanceMatrix.array[16 * i + 13];
      times.push(
        y < 1.97
          ? 0.152 + 0.073 * (1.97 - y)
          : x < 0.96
            ? 0.152 - (0.047 * Math.atan2(y - 1.97, 0.96 - x) * 2) / PI
            : surfaceDelay(m.instanceMatrix.array[16 * i + 12]),
      );
    }
    layers.push({ color, times, original });
  }
  return (p) => {
    for (const layer of layers) {
      const { color, times, resting, original } = layer;
      for (let i = 0; i < times.length; i++) {
        const intensity = Math.max(
          0,
          Math.min(1, (p - times[i]) / 0.048, (times[i] + 0.223 - p) / 0.064),
        );
        if (original) work.fromArray(original, i * 3);
        else work.copy(resting);
        work.lerp(depolarized, intensity);
        color.setXYZ(i, work.r, work.g, work.b);
      }
      color.needsUpdate = true;
    }
  };
}

export const releaseY = 1.035,
  pumpX = 2.02,
  gateZ = -0.035;

// A cut terminal cisterna, with a deep back wall and interruptions in the
// exposed rim at the two transmembrane complexes. The junctional and
// non-junctional transport sites therefore have distinct, open passages.
export function cisterna(parent, { part, mesh, ball, tube }) {
  const g = part(parent, "SR terminal cisterna");
  const outline = new T.Shape();
  outline.moveTo(1.2, 0.52);
  outline.bezierCurveTo(1.2, 0.21, 1.37, 0.085, 1.68, 0.085);
  outline.lineTo(2.22, 0.085);
  outline.bezierCurveTo(2.56, 0.085, 2.74, 0.32, 2.74, 0.65);
  outline.lineTo(2.74, 1.45);
  outline.bezierCurveTo(2.74, 1.8, 2.52, 1.98, 2.2, 1.98);
  outline.lineTo(1.66, 1.98);
  outline.bezierCurveTo(1.34, 1.98, 1.2, 1.76, 1.2, 1.53);
  outline.closePath();
  const rear = mesh(
    g,
    "Luminal wall",
    new T.ExtrudeGeometry(outline, {
      depth: 0.11,
      bevelSize: 0.085,
      bevelThickness: 0.095,
      bevelSegments: 4,
      curveSegments: 9,
    }),
    "#62968e",
  );
  rear.position.z = -0.84;
  for (let i = 0; i < 3; i++) {
    const pts = [];
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      pts.push(
        V(
          1.49 + 0.92 * t,
          0.49 + i * 0.49 + 0.13 * sin(11 * t + 2 * i),
          -0.48 + 0.06 * cos(14 * t),
        ),
      );
    }
    tube(g, "Luminal calcium-binding matrix", pts, 0.032, "#8ac2b3");
  }
  const sections = [
    [
      [1.2, releaseY + 0.147],
      [1.2, 1.57],
      [1.34, 1.87],
      [1.66, 1.98],
      [2.2, 1.98],
      [2.58, 1.85],
      [2.74, 1.48],
      [2.74, 0.64],
      [2.6, 0.25],
      [2.24, 0.085],
      [pumpX + 0.15, 0.085],
    ],
    [
      [pumpX - 0.15, 0.085],
      [1.6, 0.09],
      [1.31, 0.2],
      [1.2, 0.48],
      [1.2, releaseY - 0.147],
    ],
  ];
  for (const points of sections) {
    const shape = new T.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0)));
    const samples = shape.getSpacedPoints(points.length * 5);
    const contour = new T.Shape();
    const rim = [];
    for (const s of sides) {
      const path = s === 1 ? samples : [...samples].reverse();
      path.forEach((p, i) => {
        const tangent = shape.getTangentAt(
          s === 1 ? i / (path.length - 1) : 1 - i / (path.length - 1),
        );
        rim.push([p.x - tangent.y * 0.061 * s, p.y + tangent.x * 0.061 * s]);
      });
    }
    rim.forEach(([x, y], i) =>
      i ? contour.lineTo(x, y) : contour.moveTo(x, y),
    );
    contour.closePath();
    const wall = mesh(
      g,
      "Sectioned SR membrane",
      new T.ExtrudeGeometry(contour, {
        depth: 0.84,
        bevelSegments: 3,
        bevelThickness: 0.025,
        bevelSize: 0.018,
      }),
      "#71a99d",
    );
    wall.position.z = -0.65;
    for (const s of sides) {
      const layer = samples.map((p, i) => {
        const tangent = shape.getTangentAt(i / (samples.length - 1));
        return V(
          p.x - tangent.y * 0.055 * s,
          p.y + tangent.x * 0.055 * s,
          0.202,
        );
      });
      tube(
        g,
        "SR cut edge",
        layer,
        0.026,
        s === 1 ? "#c9dfc7" : "#a5cebb",
        samples.length,
      );
    }
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.46 + i * 0.54,
      delta = (i - 1) * 0.17;
    tube(
      g,
      "Longitudinal SR tubule",
      [
        V(2.6, y, -0.26),
        V(3.01, y + delta, -0.34),
        V(3.44, y + delta, -0.15),
        V(3.77, y + delta * 0.7, -0.05),
      ],
      0.16,
      "#81b4a9",
    );
    if (i !== 2)
      tube(
        g,
        "SR anastomosis",
        [
          V(2.95, y + delta, -0.32),
          V(3.23, y + 0.18, -0.31),
          V(3.43, y + 0.54 + delta + 0.17, -0.15),
        ],
        0.105,
        "#81b4a9",
      );
  }
  for (let i = 0; i < 11; i++) {
    ball(
      g,
      "#e9b666",
      1.52 + 0.88 * (0.5 + 0.5 * sin(1.9 * i)),
      0.38 + 0.127 * i,
      -0.29 + 0.08 * cos(i),
      0.051,
    );
  }
}

export function junction(parent, { part, ball, link }) {
  const g = part(parent, "Triad junction", 0, releaseY, gateZ);
  const lobes = [],
    sensors = [];
  // One coupled site on each cisterna. The four CaV1.1 complexes face one
  // tetrameric RyR1. Uncoupled RyRs and the rest of the array are omitted.
  for (const y of sides)
    for (const z of sides) {
      const sub = part(g, "RyR1 subunit");
      lobes.push({ sub, y, z });
      ball(sub, "#8974ab", 0.916, 0.183 * y, 0.176 * z, 0.206, 0.168, 0.165);
      ball(sub, "#b49bc1", 0.77, 0.219 * y, 0.204 * z, 0.107, 0.123, 0.132);
      ball(sub, "#6e618e", 1.052, 0.11 * y, 0.102 * z, 0.155, 0.119, 0.109);
      ball(sub, "#947ca9", 1.208, 0.085 * y, 0.085 * z, 0.176, 0.078, 0.076);
      ball(sub, "#b4a3d0", 1.37, 0.098 * y, 0.098 * z, 0.064, 0.081, 0.079);
      const x = z === 1 ? 0.42 : 0.324;
      const ca = part(g, "CaV1.1 voltage sensor", x, y * 0.193, z * 0.123);
      sensors.push({ ca, x });
      for (const a of sides)
        for (const b of sides)
          ball(ca, "#b17739", 0, 0.049 * a, 0.049 * b, 0.136, 0.054, 0.05);
      ball(ca, "#e6aa59", -0.108, 0, 0, 0.087, 0.097, 0.092);
      ball(ca, "#d79042", 0.115, 0, 0, 0.098, 0.114, 0.11);
      link(
        ca,
        "#ac7084",
        V(0.13, 0, 0),
        V(0.733 - x, y * 0.03, z * 0.082),
        0.043,
      );
    }
  const pump = part(parent, "SERCA uptake pump", pumpX, 0.085, gateZ);
  const arm = part(pump, "SERCA cytoplasmic head", 0, -0.115, 0);
  for (let i = 0; i < 9; i++) {
    const a = (TAU * i) / 9;
    ball(
      pump,
      i % 2 ? "#5683a0" : "#6c91b4",
      0.14 * cos(a),
      0,
      0.14 * sin(a),
      0.057,
      0.194,
      0.058,
      0.05 * cos(a),
    );
  }
  ball(pump, "#3f6c91", 0.134, -0.213, 0, 0.129, 0.142, 0.169, 0.31);
  ball(arm, "#7ca8c2", -0.131, -0.179, 0.08, 0.15, 0.143, 0.154, -0.47);
  ball(arm, "#a3bdd5", -0.214, -0.245, 0.053, 0.107, 0.116, 0.112);
  return (sensor, open, uptake) => {
    for (const { sub, y, z } of lobes)
      sub.position.set(0, 0.057 * open * y, 0.057 * open * z);
    for (const { ca, x } of sensors) ca.position.x = x - 0.047 * sensor;
    arm.rotation.z = 0.53 * uptake;
  };
}

export const thickY = -1.89,
  halfLength = 3.44,
  rowOffset = 0.57,
  thinLength = 2.71,
  thickLength = 4.5;
export const troponinX = [1.45, 2.46];

export function sarcomere(group, { part, ball, link, tube }) {
  const middle = part(group, "Bipolar thick filament", 0, thickY, 0.1);
  link(middle, "#99576c", V(-2.25, 0, 0), V(2.25, 0, 0), 0.157);
  for (let i = 0; i < 5; i++) {
    const pts = [];
    for (let k = 0; k <= 64; k++) {
      const a = (i * TAU) / 5 + 0.23 * k;
      pts.push(V(-2.25 + (4.5 * k) / 64, 0.134 * sin(a), 0.134 * cos(a)));
    }
    tube(middle, "Myosin tails", pts, 0.051, i % 2 ? "#c17887" : "#b3657f", 72);
  }
  for (let k = -1; k <= 1; k++)
    ball(middle, "#d5ac74", k * 0.085, 0, 0, 0.051, 0.234, 0.214);
  const sliders = [],
    motors = [];
  for (const s of sides) {
    const slider = part(middle, "Z disc and thin filaments");
    slider.scale.x = s;
    const disc = part(slider, "Z disc");
    for (let i = -1; i <= 1; i++) {
      const z = 0.24 * i;
      link(disc, "#84617d", V(0, -0.77, z), V(0, 0.77, z), 0.056);
      for (let k = -3; k < 3; k++) {
        const y = k * 0.241;
        link(disc, "#ba91a5", V(-0.066, y, z), V(0.066, y + 0.241, z), 0.034);
        link(disc, "#b4859c", V(0.066, y, z), V(-0.066, y + 0.241, z), 0.034);
        if (i < 1)
          link(disc, "#9d8199", V(0, y, z), V(0, y + 0.241, z + 0.24), 0.029);
      }
    }
    const grooves = [];
    for (const r of sides) {
      const thin = part(slider, "Actin double helix", 0, r * rowOffset, 0);
      const groove = part(thin, "Tropomyosin");
      grooves.push({ groove, r });
      for (let strand = 0; strand < 2; strand++) {
        const pts = [];
        for (let i = 0; i < 17; i++) {
          const x = -0.074 - ((i * 2 + strand) * (thinLength - 0.148)) / 33;
          const a = strand * PI + i * 0.953;
          const y = cos(a),
            z = sin(a);
          ball(
            thin,
            strand ? "#649e97" : "#78b3a4",
            x,
            y * 0.07,
            z * 0.07,
            0.092,
            0.077,
            0.084,
          );
          ball(
            thin,
            strand ? "#94c9b4" : "#a0cfb9",
            x + 0.02,
            y * 0.122,
            z * 0.122,
            0.062,
            0.04,
            0.047,
          );
          pts.push(V(x, 0.146 * cos(a + 0.89), 0.146 * sin(a + 0.89)));
        }
        tube(groove, "Regulatory strand", pts, 0.022, "#d69959", 64);
      }
      for (const x of troponinX) {
        ball(
          thin,
          "#786596",
          x - halfLength,
          0.054,
          0.117,
          0.105,
          0.114,
          0.087,
        );
        ball(
          thin,
          "#a997c1",
          x - halfLength - 0.078,
          0.122,
          0.122,
          0.07,
          0.075,
          0.08,
        );
        ball(
          thin,
          "#a997c1",
          x - halfLength + 0.073,
          0.137,
          0.134,
          0.062,
          0.075,
          0.079,
        );
      }
      for (let i = 0; i < 3; i++) {
        const anchor = 1.046 + i * 0.48;
        const arm = part(middle, "Myosin lever", s * anchor, r * 0.113, 0.093);
        const head = part(middle, "Myosin head");
        link(arm, "#894760", V(0, 0, 0), V(0, r, 0), 0.047);
        ball(head, "#c88091", 0, 0, 0, 0.14, 0.094, 0.092, -0.32 * r * s);
        ball(
          head,
          "#a95c75",
          -0.046 * s,
          -0.057 * r,
          0,
          0.098,
          0.063,
          0.069,
          -0.29 * r * s,
        );
        ball(
          head,
          "#e3a6a0",
          0.064 * s,
          0.047 * r,
          0,
          0.079,
          0.048,
          0.069,
          -0.26 * r * s,
        );
        motors.push({ arm, head, s, r, anchor });
      }
    }
    sliders.push({ slider, s, grooves });
  }
  return (shift, uncovered, attached, stroke) => {
    for (const { slider, s, grooves } of sliders) {
      slider.position.x = s * (halfLength - shift);
      for (const { groove, r } of grooves)
        groove.rotation.x = r * 0.94 * uncovered;
    }
    for (const { arm, head, s, r, anchor } of motors) {
      const dx = s * (0.182 - 0.404 * stroke);
      const dy = r * (0.098 + 0.143 * attached);
      arm.scale.y = Math.hypot(dx, dy);
      arm.rotation.z = Math.atan2(-dx * r, dy * r);
      head.position.set(s * anchor + dx, r * 0.113 + dy, 0.093);
      head.rotation.z = r * s * (stroke - 0.5) * 0.72;
    }
  };
}
