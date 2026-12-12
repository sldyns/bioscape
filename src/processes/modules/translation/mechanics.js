import { THREE } from "../../kit.js";

const direction = new THREE.Vector3(),
  up = new THREE.Vector3(0, 1, 0);

// The same unit cylinder spans backbone, cross-strand and reaction bonds.
export function alignBond(mesh, start, end, radius, minimum = 1e-5) {
  const length = direction.subVectors(end, start).length();
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.scale.set(radius, Math.max(minimum, length), radius);
  mesh.quaternion.setFromUnitVectors(up, direction.divideScalar(length || 1));
}

// Fixed-topology chains: only transforms change while seeking.
export function articulatedChain(k, count, radius, material, parent = k.group) {
  const points = Array.from({ length: count }, () => new THREE.Vector3());
  const beads = points.map(() => k.ball([0, 0, 0], radius, material, parent));
  const links = points
    .slice(1)
    .map(() => k.mesh(k.cylinder, material, [0, 0, 0], parent));
  const width = radius * 0.78;
  function commit() {
    for (let i = 0; i < count; i++) {
      beads[i].position.copy(points[i]);
      if (i) alignBond(links[i - 1], points[i - 1], points[i], width);
    }
  }
  return { points, beads, links, commit };
}
