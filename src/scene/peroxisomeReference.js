import * as THREE from "three";
import catalaseData from "./data/enzyme-1dgf.json";
import oxidaseData from "./data/enzyme-7q86.json";
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function mesh(g, geometry, color, id) {
  const m = new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.52, clearcoat: 0.12 }),
  );
  m.userData.hitId = id;
  g.add(m);
  return m;
}
function reference(data, id) {
  const g = new THREE.Group(),
    box = new THREE.Box3(),
    scratch = V(),
    chains = Object.values(data.chains);
  for (const rows of chains)
    for (const row of rows) box.expandByPoint(scratch.fromArray(row, 2));
  const center = box.getCenter(V()),
    size = box.getSize(V()),
    scale = 3 / Math.max(size.x, size.y, size.z),
    convert = (p) => p.sub(center).multiplyScalar(scale);
  const palette =
    id === "catalase"
      ? ["#7f9f8b", "#b3c4a6", "#8eacaa", "#c5ba91"]
      : ["#a89e73", "#c8bc91"];
  chains.forEach((rows, i) => {
    let path = [],
      previous = null;
    const flush = () => {
      if (path.length < 2) return;
      mesh(
        g,
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(path),
          4 * (path.length - 1),
          0.025,
          12,
          false,
        ),
        palette[i],
        id,
      );
    };
    for (const row of rows) {
      const raw = V().fromArray(row, 2);
      if (
        previous &&
        (row[0] !== previous.seq + 1 || raw.distanceTo(previous.raw) > 6)
      ) {
        flush();
        path = [];
      }
      path.push(convert(raw.clone()));
      previous = { seq: row[0], raw };
    }
    flush();
  });
  const anchors = [];
  for (const atoms of Object.values(data.cofactors)) {
    const positions = new Map(
      atoms.map((row) => [row[0], convert(V().fromArray(row, 2))]),
    );
    for (const row of atoms) {
      const p = positions.get(row[0]),
        m = mesh(
          g,
          new THREE.SphereGeometry(row[1] === "FE" ? 0.052 : 0.027, 16, 12),
          row[1] === "FE" ? "#b88749" : "#d2ad68",
          id,
        );
      m.position.copy(p);
    }
    for (const [a, b] of data.bonds) {
      if (!positions.has(a) || !positions.has(b)) continue;
      const p = positions.get(a),
        q = positions.get(b),
        d = q.clone().sub(p),
        m = mesh(
          g,
          new THREE.CylinderGeometry(0.014, 0.014, d.length(), 10),
          "#d2ad68",
          id,
        );
      m.position.copy(p).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    }
    anchors.push(
      positions.get("FE") ??
        positions.get("N5") ??
        positions.values().next().value,
    );
  }
  // One real cofactor location is annotated; all deposited copies remain visible.
  const anchor = anchors.sort((a, b) => b.z - a.z)[0];
  g.userData.landmarks = [
    {
      zh: id === "catalase" ? "血红素与中心铁" : "FAD 辅因子",
      en: id === "catalase" ? "Heme and central iron" : "FAD cofactor",
      position: anchor.toArray(),
    },
  ];
  g.rotation.set(0.18, -0.25, -0.08);
  return g;
}
export function peroxisomeReference(id) {
  if (id === "catalase" || id === "acylCoAOxidase")
    return reference(id === "catalase" ? catalaseData : oxidaseData, id);
  if (id === "oxidativeEnzymes") {
    const g = new THREE.Group(),
      cat = reference(catalaseData, "catalase"),
      oxi = reference(oxidaseData, "acylCoAOxidase");
    cat.position.set(-1.85, 0, 0);
    oxi.position.set(1.85, 0, 0);
    g.add(cat, oxi);
    // Visible backbone points in the paired 1DGF / 7Q86 view.
    g.userData.partAnchors = {
      catalase: [-1.837235, 0.616595, 0.6502],
      acylCoAOxidase: [1.860393, 0.613511, 0.603709],
    };
    return g;
  }
  return null;
}
