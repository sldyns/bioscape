import {
  BufferAttribute,
  BufferGeometry,
  Matrix3,
  Uint16BufferAttribute,
  Uint32BufferAttribute,
} from "three";
import {
  mergeAttributes,
  mergeGeometries,
} from "three/addons/utils/BufferGeometryUtils.js";

// Match Three's index width, including unused trailing vertices and the
// reserved primitive-restart value. Only inspect indices near the boundary.
function mergeIndices(meshes) {
  let vertices = 0,
    count = 0,
    wide = false;
  for (const { geometry } of meshes) {
    const { index, attributes } = geometry;
    count += index.count;
    if (!wide && vertices + attributes.position.count > 65535) {
      for (let i = index.count - 1; i >= 0; i--) {
        if (index.getX(i) + vertices >= 65535) {
          wide = true;
          break;
        }
      }
    }
    vertices += attributes.position.count;
  }
  const merged = wide
    ? new Uint32BufferAttribute(count, 1)
    : new Uint16BufferAttribute(count, 1);
  let cursor = 0,
    base = 0;
  for (const { geometry } of meshes) {
    const { index, attributes } = geometry;
    for (let i = 0; i < index.count; i++)
      merged.array[cursor++] = index.getX(i) + base;
    base += attributes.position.count;
  }
  return merged;
}

// Callers already group static meshes by compatible attributes and appearance.
// Transform views of the final buffers so even repeated meshes keep their
// own placement without allocating a transformed clone of every source.
export function mergeWorldGeometry(meshes) {
  const first = meshes[0].geometry,
    names = Object.keys(first.attributes);
  if (
    meshes.some(
      ({ geometry }) =>
        Object.keys(geometry.morphAttributes).length ||
        Boolean(geometry.index) !== Boolean(first.index) ||
        Object.keys(geometry.attributes).length !== names.length ||
        names.some((name) => {
          const attr = geometry.attributes[name];
          return (
            !attr ||
            attr.isInterleavedBufferAttribute ||
            attr.isFloat16BufferAttribute
          );
        }),
    )
  ) {
    const copies = meshes.map(({ geometry, matrixWorld }) =>
      new BufferGeometry().copy(geometry).applyMatrix4(matrixWorld),
    );
    const merged = mergeGeometries(copies);
    copies.forEach((copy) => copy.dispose());
    return merged;
  }

  const merged = new BufferGeometry(),
    normalMatrix = new Matrix3();
  if (first.index) merged.setIndex(mergeIndices(meshes));
  for (const name of names) {
    const sources = meshes.map(({ geometry }) => geometry.attributes[name]);
    const target = mergeAttributes(sources);
    if (!target) return null;
    merged.setAttribute(name, target);
    if (name !== "position" && name !== "normal" && name !== "tangent")
      continue;
    let offset = 0;
    for (let i = 0; i < sources.length; i++) {
      const end = offset + sources[i].array.length;
      const view = new BufferAttribute(
        target.array.subarray(offset, end),
        target.itemSize,
        target.normalized,
      );
      const matrix = meshes[i].matrixWorld;
      if (name === "position") view.applyMatrix4(matrix);
      else if (name === "normal")
        view.applyNormalMatrix(normalMatrix.getNormalMatrix(matrix));
      else view.transformDirection(matrix);
      offset = end;
    }
  }
  return merged;
}
