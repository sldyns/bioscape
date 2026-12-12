import * as THREE from "three";
import {
  getSpecimenLight,
  subscribeSpecimenLight,
} from "./lightingPreference.js";

// Radiance from three studio softboxes. This shader runs only while building
// the shared reflection map. Rough surfaces sample its prefiltered mip levels.
export function createSpecimenEnvironment(renderer) {
  const geometry = new THREE.BoxGeometry(8, 8, 8);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec3 viewRay;
      void main() {
        viewRay = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 viewRay;
      float softbox(vec3 ray, vec3 direction, vec2 size) {
        vec3 normal = normalize(direction);
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), normal));
        vec3 up = cross(normal, right);
        float facing = dot(ray, normal);
        vec2 uv = vec2(dot(ray, right), dot(ray, up)) / max(facing, 0.01);
        vec2 edge = abs(uv) - size;
        return step(0.0, facing) * (1.0 - smoothstep(-0.06, 0.10, max(edge.x, edge.y)));
      }
      void main() {
        vec3 ray = normalize(viewRay);
        vec3 light = mix(vec3(0.12, 0.10, 0.09), vec3(0.38, 0.47, 0.51),
          smoothstep(-0.3, 0.85, ray.y));
        light += vec3(5.8, 5.4, 4.9) * softbox(ray, vec3(-0.67, 0.75, 0.46), vec2(0.70, 0.42));
        light += vec3(3.3, 4.4, 5.1) * softbox(ray, vec3(0.80, 0.44, -0.72), vec2(0.19, 0.78));
        light += vec3(0.9, 0.96, 1.0) * softbox(ray, vec3(0.22, 0.10, 1.0), vec2(0.84, 0.58));
        gl_FragColor = vec4(light, 1.0);
      }
    `,
  });
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(geometry, material));
  let generator;
  try {
    generator = new THREE.PMREMGenerator(renderer);
    return generator.fromScene(room, 0.02);
  } finally {
    generator?.dispose();
    material.dispose();
    geometry.dispose();
  }
}

// Side lighting models the relief of folded membranes. The cooler back light
// separates overlapping edges without changing the specimen's material IDs.
export function lightSpecimen(renderer, scene, invalidate) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const sky = new THREE.HemisphereLight(0xe8efff, 0xb4a497, 0.57);
  const key = new THREE.DirectionalLight(0xfff3e6, 2.78);
  const rim = new THREE.DirectionalLight(0xd6e6ff, 1.48);
  rim.position.set(4.7, 3, -4.3);
  scene.add(sky, key, rim);
  function apply(mode) {
    const side = mode === "side";
    if (side) key.position.set(-7.5, 2.4, 1.5);
    else key.position.set(-5.8, 6.2, 4.1);
    // The widest exploded structures extend beyond the unit-length lighting
    // rig. Moving a directional light outward preserves its incidence angle.
    key.position.setLength(20);
    key.updateMatrixWorld();
    key.intensity = side ? 3.2 : 2.78;
    sky.intensity = side ? 0.37 : 0.57;
    rim.intensity = side ? 1.82 : 1.48;
    scene.environmentIntensity = side ? 0.42 : 0.56;
    scene.environmentRotation.y = side ? -0.55 : 0;
    renderer.toneMappingExposure = side ? 1.0 : 1.04;
  }
  apply(getSpecimenLight());
  const dispose = subscribeSpecimenLight((mode) => {
    apply(mode);
    if (key.castShadow) renderer.shadowMap.needsUpdate = true;
    invalidate();
  });
  return { key, dispose };
}

// Fit once per presentation and light direction. Translation between the two
// endpoint boxes stays inside their convex hull, including intermediate poses
// in a recording. Orbiting the camera does not invalidate this shadow map.
export function fitSpecimenShadow(key, parts) {
  const { shadow } = key;
  const { camera } = shadow;
  shadow.updateMatrices(key);
  const bounds = new THREE.Box3();
  const box = new THREE.Box3();
  const include = () =>
    bounds.union(box.applyMatrix4(camera.matrixWorldInverse));
  for (const { userData: data } of parts) {
    if (data.frameBounds.isEmpty()) continue;
    box.copy(data.frameBounds);
    include();
    box.copy(data.frameBounds).translate(data.offset);
    include();
    if (data.hitId === "phageSheath") {
      // Include the widened sheath even if the extended model is selected.
      box.copy(data.frameBounds);
      for (const point of [box.min, box.max]) {
        point.x += (point.x - data.home.x) * 0.4;
        point.z += (point.z - data.home.z) * 0.4;
      }
      include();
    }
  }
  if (bounds.isEmpty())
    bounds.set(new THREE.Vector3(-7, -7, -20), new THREE.Vector3(7, 7, -0.1));
  const { min, max } = bounds.expandByScalar(0.14);
  camera.left = min.x;
  camera.right = max.x;
  camera.bottom = min.y;
  camera.top = max.y;
  camera.near = Math.max(0.01, -max.z);
  camera.far = Math.max(camera.near + 0.1, -min.z);
  camera.updateProjectionMatrix();
  const texelSize = Math.max(
    (max.x - min.x) / shadow.mapSize.x,
    (max.y - min.y) / shadow.mapSize.y,
  );
  shadow.normalBias = 3 * texelSize;
  shadow.bias = (-0.8 * texelSize) / (camera.far - camera.near);
}
