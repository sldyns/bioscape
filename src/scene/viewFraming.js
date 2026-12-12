// For each frustum plane, the maximum of z ± k*x (or z ± k*y)
// on an axis-aligned box is at the corner selected by the coefficient signs.
// This includes the near side in perspective without enumerating all 8 corners.
function support(min, max, x, y, z, back, axis, scale) {
  const a = back.x + axis.x * scale;
  const b = back.y + axis.y * scale;
  const c = back.z + axis.z * scale;
  return (
    a * ((a < 0 ? min.x : max.x) + x) +
    b * ((b < 0 ? min.y : max.y) + y) +
    c * ((c < 0 ? min.z : max.z) + z)
  );
}

export function boxFitDistance(
  { min, max },
  translation,
  amount,
  axes,
  kx,
  ky,
) {
  if (max.x < min.x || max.y < min.y || max.z < min.z) return 0;
  const x = translation.x * amount;
  const y = translation.y * amount;
  const z = translation.z * amount;
  if (!axes)
    return (
      max.z +
      z +
      Math.max(
        Math.max(max.x + x, -min.x - x) * kx,
        Math.max(max.y + y, -min.y - y) * ky,
      )
    );
  return Math.max(
    support(min, max, x, y, z, axes[2], axes[0], kx),
    support(min, max, x, y, z, axes[2], axes[0], -kx),
    support(min, max, x, y, z, axes[2], axes[1], ky),
    support(min, max, x, y, z, axes[2], axes[1], -ky),
  );
}

// Presentation stores the assembled bounds once. Only the translation changes.
export function explodedFitDistance(parts, amount, aspect, fov, axes = null) {
  const ky = 1 / Math.tan((fov * Math.PI) / 360);
  const kx = ky / Math.max(aspect, 0.05);
  let distance = 0;
  for (const part of parts) {
    const { frameBounds, offset } = part.userData;
    distance = Math.max(
      distance,
      boxFitDistance(frameBounds, offset, amount, axes, kx, ky),
    );
  }
  return distance * 1.1;
}
