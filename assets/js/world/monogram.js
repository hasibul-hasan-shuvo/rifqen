/* global THREE */
/**
 * Scene 1: the Rq monogram.
 *
 * Gold and white particles fly in from all around and settle on the face of
 * the logo, then the solid 3D logo fades in. On scroll the logo breaks apart
 * and the particles pour into a single seed.
 */
import { lerp, smoothstep } from '../lib/helpers.js';
import { GOLD, WHITE } from './colors.js';
import { createGlow, getDotTexture } from './textures.js';

// The two parts of the logo, as SVG paths (same as brand/rifqen-logo).
const LOGO_PARTS = [
  {
    name: 'R',
    path: 'M0 246V4H67C88 4 106 12 119 24L120 59L112 94L116 124L181 204L180 207L212 246H160L74 146H40V246ZM40 42V108H68C72 108 76 107 80 105C80 86 85 67 94 52C88 45 78 42 68 42Z',
    color: 0xdce1ec,
    metalness: 0.25,
    roughness: 0.4,
    emissive: 0x10172a,
    z: 22,
  },
  {
    name: 'q',
    path: 'M119 24C137 9 159 0 183 0C240 0 286 46 286 103V246H246V185C226 201 204 208 180 207L114 126.56C105 115.6 93 108 80 105C80 86 85 67 94 52Q104 35 119 24ZM183 40A63 63 0 1 0 183 166A63 63 0 1 0 183 40Z',
    color: GOLD,
    metalness: 0.85,
    roughness: 0.26,
    emissive: 0x4a3500,
    z: 0,
  },
];

// SVG units → world units, and the offset that centers the 286×246 logo.
const SCALE = 0.013;
const OFFSET_X = -143;
const OFFSET_Y = 123;

const EXTRUDE = { depth: 34, bevelEnabled: true, bevelThickness: 5, bevelSize: 3, bevelSegments: 4, curveSegments: 24 };

/**
 * Picks `count` random points on the flat face of the shapes, spread evenly by
 * area. Returns points in SVG units.
 */
function samplePointsOnShapes(shapes, count) {
  const flat = new THREE.ShapeGeometry(shapes, 8);
  const position = flat.attributes.position;
  const index = flat.index.array;

  // Build a list of triangles with a running total of their areas.
  const triangles = [];
  const cumulativeArea = [];
  let totalArea = 0;
  for (let k = 0; k < index.length; k += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(position, index[k]);
    const b = new THREE.Vector3().fromBufferAttribute(position, index[k + 1]);
    const c = new THREE.Vector3().fromBufferAttribute(position, index[k + 2]);
    const area = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).length() / 2;
    totalArea += area;
    triangles.push([a, b, c]);
    cumulativeArea.push(totalArea);
  }

  const points = [];
  for (let k = 0; k < count; k++) {
    // Choose a triangle (bigger ones more often), then a random point inside it.
    const pick = Math.random() * totalArea;
    const [A, B, C] = triangles[cumulativeArea.findIndex((sum) => sum >= pick)];
    let u = Math.random();
    let v = Math.random();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    points.push({
      x: A.x + (B.x - A.x) * u + (C.x - A.x) * v,
      y: A.y + (B.y - A.y) * u + (C.y - A.y) * v,
    });
  }
  return points;
}

/** Random point on a sphere shell around the logo, where a particle starts. */
function randomStartPoint() {
  const radius = 9 + Math.random() * 9;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  return [
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta),
    radius * Math.cos(phi) - 4,
  ];
}

export function createMonogram(scene, { isSmall, reducedMotion }) {
  const holder = new THREE.Group(); // rotates with the pointer
  const logo = new THREE.Group();
  const materials = [];
  const targets = []; // where each particle settles: { x, y, z, isGold }

  if (THREE.SVGLoader) {
    const loader = new THREE.SVGLoader();
    LOGO_PARTS.forEach((part, partIndex) => {
      const svg = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${part.path}"/></svg>`);
      const shapes = svg.paths.flatMap((p) => THREE.SVGLoader.createShapes(p));

      const material = new THREE.MeshStandardMaterial({
        color: part.color,
        metalness: part.metalness,
        roughness: part.roughness,
        emissive: part.emissive,
        transparent: true,
        opacity: 0,
      });
      materials.push(material);
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shapes, EXTRUDE), material);
      mesh.position.z = part.z;
      logo.add(mesh);

      // Particle targets on the front face, converted to world units.
      const count = isSmall ? 700 : 1300;
      for (const p of samplePointsOnShapes(shapes, count)) {
        targets.push({
          x: (p.x + OFFSET_X) * SCALE,
          y: -(p.y - OFFSET_Y) * SCALE, // SVG y points down
          z: (part.z + 40) * SCALE,
          isGold: partIndex === 1,
        });
      }
    });
    logo.scale.set(SCALE, -SCALE, SCALE);
    logo.position.set(OFFSET_X * SCALE, OFFSET_Y * SCALE, 0);
  }
  holder.add(logo);
  scene.add(holder);

  const halo = createGlow(GOLD, 10, 0);
  halo.position.z = -1.5;
  scene.add(halo);

  // ----- Particles -----
  const count = targets.length;
  const start = new Float32Array(count * 3);
  const target = new Float32Array(count * 3);
  const delay = new Float32Array(count);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const pointerPush = new Float32Array(count * 2); // offset from the cursor pushing particles away
  const gold = new THREE.Color(GOLD);
  const white = new THREE.Color(WHITE);

  targets.forEach((t, k) => {
    start.set(randomStartPoint(), k * 3);
    target.set([t.x, t.y, t.z], k * 3);
    delay[k] = Math.random() * 0.45 + (t.x + 2) * 0.04; // left side arrives first
    const color = t.isGold ? gold : white;
    colors.set([color.r, color.g, color.b], k * 3);
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const particleMaterial = new THREE.PointsMaterial({
    size: isSmall ? 0.09 : 0.075,
    map: getDotTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(geometry, particleMaterial);
  scene.add(particles);

  // Pointer position on the logo plane, used to push particles away.
  const logoPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.5);
  const pointerOnLogo = new THREE.Vector3(99, 99, 0);

  /** Runs every frame. */
  function update(state, frame) {
    const { time, parallax, raycaster, pointerNdc, camera } = frame;
    const assemble = state.assemble;
    const dissolve = state.dissolve;

    // Solid logo: fades in at the end of assembling, out as it dissolves.
    const solid = smoothstep(0.78, 1, assemble) * (1 - smoothstep(0, 0.35, dissolve));
    materials.forEach((m) => {
      m.opacity = solid;
      m.visible = solid > 0.002;
    });
    holder.rotation.y = (reducedMotion ? 0 : Math.sin(time * 0.45) * 0.22) + parallax.x * 0.6;
    holder.rotation.x = parallax.y * 0.25;
    holder.scale.setScalar(1 - dissolve * 0.5);
    halo.material.opacity = (0.22 + Math.sin(time * 1.2) * 0.04) * solid;

    // Where the pointer touches the logo plane (roughly undoing the logo's turn).
    raycaster.setFromCamera(pointerNdc, camera);
    raycaster.ray.intersectPlane(logoPlane, pointerOnLogo);
    const cos = Math.cos(holder.rotation.y);
    const sin = Math.sin(holder.rotation.y);
    pointerOnLogo.x = pointerOnLogo.x * cos - pointerOnLogo.z * sin;

    const shrink = 1 - dissolve * 0.5;
    const canPush = assemble >= 1 && dissolve < 0.05 && !reducedMotion;

    for (let k = 0; k < count; k++) {
      const i3 = k * 3;
      const i2 = k * 2;

      // 1. Fly from the start point to the logo.
      const arrive = smoothstep(0, 1, assemble * 1.5 - delay[k]);
      let x = lerp(start[i3], target[i3], arrive);
      let y = lerp(start[i3 + 1], target[i3 + 1], arrive);
      let z = lerp(start[i3 + 2], target[i3 + 2], arrive);

      // 2. On dissolve, follow the logo's turn and swirl down into the seed.
      if (dissolve > 0) {
        const turnedX = (x * cos + z * sin) * shrink;
        const turnedZ = (-x * sin + z * cos) * shrink;
        const pour = smoothstep(0, 1, dissolve * 1.25 - delay[k] * 0.5);
        const swirl = Math.sin(pour * Math.PI) * (1 - pour) * 1.6;
        x = lerp(turnedX, 0, pour) + Math.cos(k + time) * swirl;
        y = lerp(y * shrink, state.seedY, pour) + Math.sin(k * 1.3 + time) * swirl;
        z = lerp(turnedZ, 0, pour);
      }

      // 3. Particles near the pointer get pushed away, then drift back.
      if (canPush) {
        const dx = x - pointerOnLogo.x;
        const dy = y - pointerOnLogo.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 1.6) {
          const force = (1.6 - distSq) * 0.05;
          pointerPush[i2] += dx * force;
          pointerPush[i2 + 1] += dy * force;
        }
      }
      pointerPush[i2] *= 0.92;
      pointerPush[i2 + 1] *= 0.92;

      positions[i3] = x + pointerPush[i2];
      positions[i3 + 1] = y + pointerPush[i2 + 1];
      positions[i3 + 2] = z;
    }
    geometry.attributes.position.needsUpdate = true;

    // Bright while flying, dim once the solid logo shows, flare while pouring.
    const flying = assemble < 1 ? 1 - smoothstep(0.85, 1, assemble) * 0.7 : 0.3;
    particleMaterial.opacity = flying * (1 - smoothstep(0.55, 0.95, dissolve)) + Math.sin(Math.PI * dissolve) * 0.9;
    particles.visible = particleMaterial.opacity > 0.01;
  }

  return { update };
}
