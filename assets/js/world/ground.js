/* global THREE */
/**
 * The ground, the faint star inlay, golden roots (vision: value for people)
 * and the gold dust floating in the air.
 */
import { GOLD, GROUND_Y, MIDNIGHT } from './colors.js';
import { createStarOutline, getDotTexture } from './textures.js';

const ROOT_STEP = 0.18; // length of one root segment

/**
 * Grows roots as random walks from the center. Every vertex remembers when it
 * was "born" (0 = first, 1 = last), so a shader can reveal them in order.
 */
function growRoots(isSmall) {
  const vertices = [];
  const birth = [];

  function branch(x, z, angle, length, depth, bornAt) {
    const steps = Math.round(length / ROOT_STEP);
    let t = bornAt;
    for (let s = 0; s < steps; s++) {
      angle += (Math.random() - 0.5) * 0.5; // wander a little
      const nx = x + Math.cos(angle) * ROOT_STEP;
      const nz = z + Math.sin(angle) * ROOT_STEP;
      const nt = t + ROOT_STEP / 9;
      vertices.push(x, GROUND_Y + 0.02, z, nx, GROUND_Y + 0.02, nz);
      birth.push(t, nt);

      // Sometimes split off a thinner side root.
      const splitChance = (0.06 * (4 - depth)) / 2;
      if (depth < 3 && Math.random() < splitChance) {
        const turn = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6);
        branch(nx, nz, angle + turn, length * (0.4 + Math.random() * 0.3), depth + 1, nt);
      }
      x = nx;
      z = nz;
      t = nt;
    }
  }

  const rootCount = isSmall ? 7 : 10;
  for (let i = 0; i < rootCount; i++) {
    const angle = (i / rootCount) * Math.PI * 2 + Math.random() * 0.3;
    branch(0, 0, angle, 5 + Math.random() * 5, 0, 0);
  }

  const lastBirth = Math.max(...birth);
  return { vertices, birth: birth.map((b) => b / lastBirth) };
}

// Draws only the part of the roots that has grown, with a bright tip.
const rootShader = {
  vertexShader: `
    attribute float birth;
    varying float vBirth;
    varying float vDepth;
    void main() {
      vBirth = birth;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float grow;
    uniform vec3 col;
    uniform vec3 fogColor;
    varying float vBirth;
    varying float vDepth;
    void main() {
      if (vBirth > grow) discard;
      float tip = smoothstep(grow - 0.08, grow, vBirth);
      vec3 color = mix(col * 0.75, vec3(1.0, 0.9, 0.6) * 1.25, tip);
      float fog = exp(-pow(vDepth * 0.05, 2.0));
      gl_FragColor = vec4(mix(fogColor, color, fog), 1.0);
    }`,
};

export function createGround(scene, { isSmall, reducedMotion }) {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(60, 64),
    new THREE.MeshStandardMaterial({ color: 0x0d1424, roughness: 0.92, metalness: 0.05 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y;
  scene.add(ground);

  const inlay = createStarOutline(
    3.2,
    GROUND_Y + 0.01,
    new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0 }),
  );
  scene.add(inlay);

  // ----- Roots -----
  const roots = growRoots(isSmall);
  const rootGeometry = new THREE.BufferGeometry();
  rootGeometry.setAttribute('position', new THREE.Float32BufferAttribute(roots.vertices, 3));
  rootGeometry.setAttribute('birth', new THREE.Float32BufferAttribute(roots.birth, 1));
  const rootMaterial = new THREE.ShaderMaterial({
    uniforms: {
      grow: { value: 0 },
      col: { value: new THREE.Color(GOLD) },
      fogColor: { value: new THREE.Color(MIDNIGHT) },
    },
    ...rootShader,
  });
  scene.add(new THREE.LineSegments(rootGeometry, rootMaterial));

  // ----- Dust drifting upward -----
  const dustCount = isSmall ? 500 : 1100;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSpeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions.set([(Math.random() - 0.5) * 40, GROUND_Y + Math.random() * 16, 8 - Math.random() * 44], i * 3);
    dustSpeed[i] = 0.002 + Math.random() * 0.006;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  scene.add(
    new THREE.Points(
      dustGeometry,
      new THREE.PointsMaterial({
        color: GOLD,
        size: 0.06,
        map: getDotTexture(),
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );

  function update(state, frame) {
    rootMaterial.uniforms.grow.value = state.roots;
    inlay.children.forEach((line) => {
      line.material.opacity = state.roots * 0.35;
    });

    // Dust rises, faster while scrolling fast, and wraps back to the ground.
    if (!reducedMotion) {
      for (let i = 0; i < dustCount; i++) {
        const yIndex = i * 3 + 1;
        dustPositions[yIndex] += dustSpeed[i] * frame.delta * (1 + frame.scrollVelocity * 6);
        if (dustPositions[yIndex] > GROUND_Y + 16) dustPositions[yIndex] = GROUND_Y;
      }
      dustGeometry.attributes.position.needsUpdate = true;
    }
  }

  return { ground, update };
}
