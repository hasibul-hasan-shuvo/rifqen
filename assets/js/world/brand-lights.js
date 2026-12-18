/* global THREE */
/**
 * Brands scene: one glowing light per brand, waiting beyond the last arch.
 * The color and shape of each light come from site.json. Clicking a light
 * opens the brand's website (when it has one).
 */
import { isHexColor, smoothstep } from '../lib/helpers.js';
import { GOLD } from './colors.js';
import { createGlow } from './textures.js';

/** Shapes a brand can pick in the admin panel. Unknown names fall back to a sphere. */
export const BRAND_SHAPES = {
  octahedron: () => new THREE.OctahedronGeometry(0.32, 0),
  torus: () => new THREE.TorusGeometry(0.26, 0.09, 16, 40),
  sphere: () => new THREE.SphereGeometry(0.3, 32, 24),
  cone: () => new THREE.ConeGeometry(0.28, 0.52, 4),
  cube: () => new THREE.BoxGeometry(0.4, 0.4, 0.4),
  icosahedron: () => new THREE.IcosahedronGeometry(0.32, 0),
  dodecahedron: () => new THREE.DodecahedronGeometry(0.32, 0),
  ring: () => new THREE.TorusGeometry(0.28, 0.04, 12, 48),
};

/**
 * Where each light goes.
 * Desktop: one gentle arc, spread to fit the screen.
 * Mobile: rows of up to three, smaller, above the text card.
 */
function lightPosition(index, total, z, isSmall) {
  if (isSmall) {
    const perRow = total <= 3 ? total : Math.ceil(total / 2);
    const row = Math.floor(index / perRow);
    const inThisRow = row ? total - perRow : perRow;
    const column = index - row * perRow - (inThisRow - 1) / 2;
    return { x: column * 1.45, y: 3.3 - row * 1.25, z, scale: 0.7 };
  }
  const offset = index - (total - 1) / 2; // 0 in the middle
  const spacing = Math.min(2.6, 11 / Math.max(1, total - 1));
  const spread = spacing / 2.6;
  return {
    x: offset * spacing,
    y: 1.55 - Math.abs(offset) * 0.3 * spread,
    z: z - Math.abs(offset) * 0.8 * spread,
    scale: 1,
  };
}

export function createBrandLights(scene, { layout, isSmall }) {
  const z = layout.lastGateZ - 16;

  const lights = layout.brands.map((brand, i) => {
    const color = isHexColor(brand.color) ? brand.color : '#F2C94C';
    const makeShape = BRAND_SHAPES[brand.shape] || BRAND_SHAPES.sphere;
    const mesh = new THREE.Mesh(
      makeShape(),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        metalness: 0.5,
        roughness: 0.3,
      }),
    );
    const group = new THREE.Group();
    group.add(mesh, createGlow(color, 2.2, 0.8));

    const place = lightPosition(i, layout.brands.length, z, isSmall);
    group.position.set(place.x, place.y, place.z);
    group.scale.setScalar(0.001);
    scene.add(group);

    return {
      group,
      mesh,
      baseY: place.y,
      size: place.scale,
      name: brand.name,
      category: brand.category,
      url: brand.link,
    };
  });

  // A far light ahead that grows at the very end: "what comes next".
  const ahead = createGlow(GOLD, 1, 0);
  ahead.position.set(0, -2.5, layout.lastGateZ - 21.5);
  scene.add(ahead);

  function update(state, { time }) {
    const count = lights.length;
    // Lights appear one after another. The stagger shrinks as brands are added,
    // so the last light is always fully shown when state.brands reaches 1.
    const stagger = count > 1 ? 0.4 / (count - 1) : 0;
    lights.forEach((light, i) => {
      const startAt = 0.2 + i * stagger;
      const shown = smoothstep(startAt, startAt + 0.4, state.brands);
      light.group.scale.setScalar(Math.max(0.001, shown) * light.size);
      light.group.position.y = light.baseY - Math.cos(time * 1.3 + i) * 0.09; // gentle bob
      light.mesh.rotation.set(time * 0.6 + i, time * 0.8, 0);
    });
    ahead.material.opacity = state.brands * 0.5;
    ahead.scale.setScalar(2 + state.brands * 18);
  }

  /** The brand light under the pointer, or null. Only once the lights are visible. */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(clientX, clientY, camera, state) {
    if (state.brands < 0.6) return null;
    ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(lights.map((l) => l.mesh))[0];
    return hit ? lights.find((l) => l.mesh === hit.object) : null;
  }

  return { lights, update, pick };
}
