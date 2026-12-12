import { Vector3 } from "three";

const sections = 400;
const chordStep = 1 / 400;
const bendRadius = 0.15;

export function createAccessArcReference(centerX) {
  const radius = 0.67,
    turn = 1.65 * Math.PI * 2;
  const arcLength = Math.hypot(0.68, radius * turn);
  const total = 7.2 - 0.68 + arcLength;
  const left = centerX - 0.34 + 3.6;
  const right = left + arcLength;
  const theta = Math.atan2(radius * turn, 0.68);
  const trim = bendRadius * Math.tan(theta / 2);
  const bendLength = bendRadius * theta;
  const extension = 2 * trim - bendLength;
  const entry = left + trim - bendLength;
  const exit = right - trim;

  // Integrate each turn forward on the unrolled cylinder (x, R * phi).
  // Extending the free arms leaves the helical sequence coordinates intact.
  function sample(s, out) {
    const d = s * total;
    if (d < entry) return out.set(d - 3.6 - extension, 0, radius);
    if (d < left + trim) {
      const angle = (d - entry) / bendRadius;
      const x = centerX - 0.34 - trim + bendRadius * Math.sin(angle);
      const phi = (bendRadius * (1 - Math.cos(angle))) / radius;
      return out.set(x, radius * Math.sin(phi), radius * Math.cos(phi));
    }
    if (d <= exit) {
      const t = (d - left) / arcLength;
      return out.set(
        centerX - 0.34 + 0.68 * t,
        radius * Math.sin(t * turn),
        radius * Math.cos(t * turn),
      );
    }
    if (d < exit + bendLength) {
      const angle = theta - (d - exit) / bendRadius;
      const x =
        centerX +
        0.34 -
        trim * Math.cos(theta) +
        bendRadius * (Math.sin(theta) - Math.sin(angle));
      const phi =
        turn +
        (bendRadius * (Math.cos(angle) - Math.cos(theta)) -
          trim * Math.sin(theta)) /
          radius;
      return out.set(x, radius * Math.sin(phi), radius * Math.cos(phi));
    }
    return out.set(
      centerX + 0.34 + d - right + extension,
      radius * Math.sin(turn),
      radius * Math.cos(turn),
    );
  }

  const tangents = [],
    normals = [];
  const point = new Vector3(),
    incoming = new Vector3(),
    bisector = new Vector3();
  for (let i = 0; i <= sections; i++) {
    const s = i / sections;
    sample(s, point);
    sample(s - chordStep, incoming)
      .sub(point)
      .normalize()
      .negate();
    const tangent = sample(s + chordStep, new Vector3())
      .sub(point)
      .normalize()
      .add(incoming)
      .normalize();
    tangents.push(tangent);
    // The left arm starts along +X. Two reflections rotate the old tangent
    // onto the new one without introducing a roll about the strand axis.
    if (!i) normals.push(new Vector3(0, -1, 0));
    else {
      const previous = tangents[i - 1];
      bisector.addVectors(previous, tangent).normalize();
      normals.push(normals[i - 1].clone().reflect(previous).reflect(bisector));
    }
  }
  const axis = new Vector3(),
    across = new Vector3(),
    up = new Vector3();
  function rail(s, out, side) {
    const u = Math.max(0, Math.min(1, s)) * sections;
    const i = Math.min(Math.floor(u), sections - 1);
    axis.lerpVectors(tangents[i], tangents[i + 1], u - i).normalize();
    across
      .lerpVectors(normals[i], normals[i + 1], u - i)
      .projectOnPlane(axis)
      .normalize();
    up.crossVectors(axis, across).normalize();
    const phase = s * (total * 15);
    return sample(s, out)
      .addScaledVector(across, side * 0.068 * Math.cos(phase))
      .addScaledVector(up, side * 0.068 * Math.sin(phase));
  }
  return {
    sample,
    sampleSite: (s, out) => sample((3.38 + (s - 0.5) * 0.35) / total, out),
    sampleA: (s, out) => rail(s, out, 1),
    sampleB: (s, out) => rail(s, out, -1),
  };
}
