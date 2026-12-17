/* global THREE */
/**
 * Mission scene: a golden sprout with three leaves, one for each question
 * we ask before making a product.
 */
import { smoothstep } from '../lib/helpers.js';
import { GOLD, GROUND_Y } from './colors.js';
import { createGlow } from './textures.js';

const STEM_HEIGHT = 2.45;

// Where each leaf sits: x, y (height on the stem), z, and its tilt.
const LEAVES = [
  { x: 0.95, y: 1.0, z: 0.12, tilt: -1.05 },
  { x: -0.95, y: 1.6, z: -0.1, tilt: 1.05 },
  { x: 0, y: STEM_HEIGHT, z: 0, tilt: 0 }, // top leaf, no side branch
];

function leafGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.28, 0.18, 0.34, 0.62, 0, 1);
  shape.bezierCurveTo(-0.34, 0.62, -0.28, 0.18, 0, 0);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 16,
  });
}

export function createSprout(scene) {
  const sprout = new THREE.Group();
  sprout.position.set(0, GROUND_Y, 0);
  scene.add(sprout);

  const stemMaterial = new THREE.MeshStandardMaterial({
    color: 0xc9a43a,
    metalness: 0.7,
    roughness: 0.35,
    emissive: 0x2a1e00,
  });
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, 0.8, 0),
    new THREE.Vector3(-0.06, 1.6, 0.04),
    new THREE.Vector3(0, STEM_HEIGHT, 0),
  ]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 40, 0.045, 8), stemMaterial);
  stem.scale.set(1, 0.001, 1);
  sprout.add(stem);

  const sharedLeafGeometry = leafGeometry();

  const leaves = LEAVES.map(({ x, y, z, tilt }, i) => {
    const isTop = i === 2;
    const from = isTop ? new THREE.Vector3(0, 2.2, 0) : stemCurve.getPoint(y / STEM_HEIGHT - 0.02);
    const to = new THREE.Vector3(x * 0.55, y + 0.05, z);

    // Small side branch from the stem to the leaf.
    let branch = null;
    if (!isTop) {
      const curve = new THREE.QuadraticBezierCurve3(from, new THREE.Vector3(x * 0.25, y + 0.12, z * 0.5), to);
      branch = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.025, 6), stemMaterial);
      branch.scale.setScalar(0.001);
      sprout.add(branch);
    }

    const material = new THREE.MeshStandardMaterial({
      color: GOLD,
      metalness: 0.6,
      roughness: 0.3,
      emissive: GOLD,
      emissiveIntensity: 0,
      side: THREE.DoubleSide,
    });
    const leaf = new THREE.Mesh(sharedLeafGeometry, material);
    leaf.position.copy(to);
    leaf.rotation.set(0.2, i ? -0.4 : 0.4, tilt);
    leaf.scale.setScalar(0.001);
    sprout.add(leaf);

    // A glow at the leaf tip; the question labels attach here.
    const glow = createGlow(GOLD, 0.8, 0);
    glow.position.copy(to).add(new THREE.Vector3(Math.sin(-tilt) * 0.4, Math.cos(tilt) * 0.4, 0.05));
    sprout.add(glow);

    return { branch, leaf, material, glow };
  });

  function update(state, { time }) {
    stem.scale.y = Math.max(0.001, state.stem);
    // The sprout sinks away when the arches arrive.
    sprout.position.y = GROUND_Y - smoothstep(8.8, 9.25, state.time) * 3.2;

    [state.leaf1, state.leaf2, state.leaf3].forEach((progress, i) => {
      const { branch, leaf, material, glow } = leaves[i];
      const grown = smoothstep(0, 0.5, progress);
      const lit = smoothstep(0.4, 1, progress);
      if (branch) branch.scale.setScalar(Math.max(0.001, grown));
      leaf.scale.setScalar(Math.max(0.001, grown * 0.62));
      material.emissiveIntensity = lit * (0.3 + Math.sin(time * 2 + i) * 0.06);
      glow.material.opacity = lit * 0.35 * (1 - smoothstep(7.4, 8.2, state.time));
    });
  }

  /** World position of a leaf tip (for its label). */
  function leafTip(index, target) {
    target.copy(leaves[index].glow.position);
    return sprout.localToWorld(target);
  }

  return { update, leafTip };
}
