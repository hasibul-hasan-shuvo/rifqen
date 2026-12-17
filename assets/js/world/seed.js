/* global THREE */
/**
 * The seed that the monogram pours into, and the light beam that rises from
 * it (vision: towards Allah).
 */
import { smoothstep } from '../lib/helpers.js';
import { GOLD, GROUND_Y } from './colors.js';
import { createGlow } from './textures.js';

const BEAM_HEIGHT = 26;

// Fades the beam out toward the top.
const beamShader = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform float op;
    uniform vec3 col;
    varying vec2 vUv;
    void main() {
      float alpha = pow(1.0 - vUv.y, 1.6) * op;
      gl_FragColor = vec4(mix(col, vec3(1.0, 0.97, 0.85), 0.3), alpha);
    }`,
};

export function createSeed(scene) {
  // ----- Seed -----
  const seed = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  const glow = createGlow(GOLD, 2.2, 0);
  seed.add(core, glow);
  seed.visible = false;
  scene.add(seed);

  const light = new THREE.PointLight(GOLD, 0, 14, 1.6);
  scene.add(light);

  // ----- Beam: a soft outer cone and a bright thin core -----
  const beamMaterial = new THREE.ShaderMaterial({
    uniforms: { op: { value: 0 }, col: { value: new THREE.Color(GOLD) } },
    ...beamShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.14, BEAM_HEIGHT, 24, 1, true).translate(0, BEAM_HEIGHT / 2, 0),
    beamMaterial,
  );
  beam.position.set(0, GROUND_Y, 0);
  beam.scale.y = 0.001;
  scene.add(beam);

  const beamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.04, BEAM_HEIGHT, 8, 1, true).translate(0, BEAM_HEIGHT / 2, 0),
    new THREE.MeshBasicMaterial({
      color: 0xfff1c4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beamCore.position.copy(beam.position);
  scene.add(beamCore);

  function update(state, { time }) {
    // Seed appears as the monogram finishes dissolving.
    const shown = smoothstep(0.55, 1, state.dissolve);
    seed.visible = state.dissolve > 0.55;
    seed.position.y = state.seedY;
    glow.material.opacity = shown * (0.85 + Math.sin(time * 2.4) * 0.12);
    glow.scale.setScalar(1.6 + shown * 0.8 + state.roots * 1.6);
    core.scale.setScalar(shown);
    light.position.set(0, state.seedY + 0.4, 0);
    light.intensity = shown * 1.2 + state.roots * 2.2;

    // Beam grows up, then dims during the mission and the brand scenes.
    beam.scale.y = Math.max(0.001, state.beam);
    beamCore.scale.y = beam.scale.y;
    const strength = state.beam * (1 - smoothstep(5.0, 5.6, state.time) * 0.88) * (1 - state.brands * 0.6);
    beamMaterial.uniforms.op.value = strength * (0.32 + Math.sin(time * 1.7) * 0.04);
    beamCore.material.opacity = strength * 0.5;
  }

  return { update };
}
