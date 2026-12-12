import { THREE } from "../../kit.js";

// Fixed-topology tube. All buffers and scratch vectors are allocated at creation.
export const dynamicTube = tube.bind(null, false);
export const strandTube = tube.bind(null, true);

function tube(continuous, parent, material, count = 240, radius = 0.05) {
  const sides = 8;
  const cosines = new Float64Array(sides),
    sines = new Float64Array(sides);
  for (let j = 0; j < sides; j++) {
    const a = (j * Math.PI * 2) / sides;
    cosines[j] = (continuous ? 1 : radius) * Math.cos(a);
    sines[j] = (continuous ? 1 : radius) * Math.sin(a);
  }
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((count + 1) * sides * 3);
  const normals = continuous ? new Float32Array(positions.length) : null;
  if (normals)
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  const indices = [];
  for (let i = 0; i < count; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  const p = new THREE.Vector3(),
    next = new THREE.Vector3(),
    ahead = new THREE.Vector3(),
    tangent = new THREE.Vector3(),
    following = new THREE.Vector3(),
    n = new THREE.Vector3(),
    b = new THREE.Vector3();
  function update(sample) {
    let limit = 1;
    if (continuous) {
      sample(0, p);
      sample(1 / count, next);
      tangent.subVectors(next, p).normalize();
      n.set(tangent.y, -tangent.x, 0).normalize();
      if (!n.lengthSq()) n.set(0, 1, 0);
    }
    for (let i = 0; i <= count; i++) {
      let scale = limit;
      if (continuous) {
        if (i < count) {
          b.subVectors(next, p);
          const length = b.length();
          b.divideScalar(length || 1);
          if (i + 1 < count) {
            sample((i + 2) / count, ahead);
            following.subVectors(ahead, next).normalize().add(b).normalize();
          } else following.copy(b);
          // Each ring must stay on its own side of its neighbor's plane.
          // Its furthest projection onto that normal is r * sin(bend).
          const cosine = tangent.dot(following);
          const reach = radius * Math.sqrt(Math.max(0, 1 - cosine * cosine));
          limit = 1;
          if (reach > 0) {
            const ratio = (0.999 * length) / reach;
            scale = Math.min(scale, ratio * following.dot(b));
            limit = Math.min(1, ratio * tangent.dot(b));
          }
        }
      } else {
        const t = i / count;
        sample(t, p);
        sample(Math.max(0, t - 0.0001), next);
        sample(Math.min(1, t + 0.0001), ahead);
        tangent.subVectors(ahead, next).normalize();
        b.set(0, 0, 1);
        if (Math.abs(tangent.z) > 0.9) b.set(0, 1, 0);
        n.crossVectors(tangent, b).normalize();
      }
      b.crossVectors(tangent, n).normalize();
      const width = radius * scale;
      for (let j = 0; j < sides; j++) {
        const c = cosines[j],
          s = sines[j];
        const k = (i * sides + j) * 3;
        if (normals) {
          // Radial shading is independent of the arbitrary triangle diagonal
          // and of the spacing of samples on either side of a sharp bend.
          const x = n.x * c + b.x * s,
            y = n.y * c + b.y * s,
            z = n.z * c + b.z * s;
          normals[k] = x;
          normals[k + 1] = y;
          normals[k + 2] = z;
          positions[k] = p.x + x * width;
          positions[k + 1] = p.y + y * width;
          positions[k + 2] = p.z + z * width;
        } else {
          positions[k] = p.x + n.x * c + b.x * s;
          positions[k + 1] = p.y + n.y * c + b.y * s;
          positions[k + 2] = p.z + n.z * c + b.z * s;
        }
      }
      if (continuous && i < count) {
        // Reflect about the tangent bisector for zero axial twist.
        n.reflect(tangent.add(following).normalize());
        tangent.copy(following);
        p.copy(next);
        next.copy(ahead);
      }
    }
    geometry.attributes.position.needsUpdate = true;
    if (normals) geometry.attributes.normal.needsUpdate = true;
    else geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
  return { mesh, update };
}

export function moveSegment(mesh, a, b, radius, scratch) {
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  scratch.subVectors(b, a);
  mesh.scale.set(radius, Math.max(scratch.length(), 0.00001), radius);
  scratch.normalize();
  mesh.quaternion.setFromUnitVectors(UP, scratch);
}
const UP = new THREE.Vector3(0, 1, 0);

// A rotation-minimizing frame is rebuilt deterministically from the same first
// normal on each seek. With binormal = tangent × normal, cos(theta)*normal +
// sin(theta)*binormal gives positive (right-handed) twist along the centerline.
// All arrays and scratch objects are owned by this construction, never a frame.
export function rightHandedDuplex(centerline, radius, twist, count = 1600) {
  // Only the transported frame is retained. Strand samples evaluate their own
  // centerline position, so a second array of centerline points was never read.
  const tangents = Array.from({ length: count + 1 }, () => new THREE.Vector3());
  const normals = Array.from({ length: count + 1 }, () => new THREE.Vector3());
  const before = new THREE.Vector3(),
    after = new THREE.Vector3();
  const tangent = new THREE.Vector3(),
    normal = new THREE.Vector3();
  const binormal = new THREE.Vector3(),
    q = new THREE.Quaternion();
  const reference = new THREE.Vector3(0, 0, 1);
  function update() {
    for (let i = 0; i <= count; i++) {
      const s = i / count;
      centerline(Math.max(0, s - 0.00001), before);
      centerline(Math.min(1, s + 0.00001), after);
      tangents[i].subVectors(after, before).normalize();
      if (i === 0) {
        reference.set(0, 0, Math.abs(tangents[i].z) < 0.9 ? 1 : 0);
        if (!reference.z) reference.y = 1;
        normals[i].crossVectors(tangents[i], reference).normalize();
      } else {
        q.setFromUnitVectors(tangents[i - 1], tangents[i]);
        normals[i].copy(normals[i - 1]).applyQuaternion(q);
        normals[i]
          .addScaledVector(tangents[i], -normals[i].dot(tangents[i]))
          .normalize();
      }
    }
  }
  function strand(s, out, side) {
    const coordinate = Math.max(0, Math.min(1, s)) * count;
    const i = Math.min(count - 1, Math.floor(coordinate)),
      t = coordinate - i;
    tangent
      .copy(tangents[i])
      .lerp(tangents[i + 1], t)
      .normalize();
    normal.copy(normals[i]).lerp(normals[i + 1], t);
    normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
    binormal.crossVectors(tangent, normal).normalize();
    centerline(s, out);
    return out
      .addScaledVector(normal, side * radius * Math.cos(s * twist))
      .addScaledVector(binormal, side * radius * Math.sin(s * twist));
  }
  update();
  return {
    update,
    sampleA: (s, out) => strand(s, out, 1),
    sampleB: (s, out) => strand(s, out, -1),
  };
}
