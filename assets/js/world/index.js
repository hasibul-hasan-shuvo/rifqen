/* global THREE */
/**
 * The 3D world. Builds the renderer, camera, lights and every scene object,
 * and returns `render(now, state)`, called once per frame.
 *
 * Returns null when WebGL is not available; the site then shows text only.
 */
import { createBrandLights } from './brand-lights.js';
import { MIDNIGHT } from './colors.js';
import { createGateways } from './gateways.js';
import { createGround } from './ground.js';
import { createLabels } from './labels.js';
import { createMonogram } from './monogram.js';
import { createSeed } from './seed.js';
import { createSprout } from './sprout.js';

function createRenderer(canvas, isSmall) {
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isSmall, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isSmall ? 1.5 : 2));
    renderer.setClearColor(MIDNIGHT, 1);
    return renderer;
  } catch (error) {
    console.warn('WebGL is not available:', error);
    return null;
  }
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0x8fa3d6, MIDNIGHT, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(-5, 8, 8);
  const rim = new THREE.DirectionalLight(0x5a74b8, 0.8);
  rim.position.set(6, 2, -8);
  scene.add(key, rim);
}

/** Wide screens use a narrow lens; tall phone screens a wider one. */
const baseFov = () => (innerWidth / innerHeight < 0.8 ? 62 : 42);

export function createWorld({ canvas, data, layout, motion, isSmall, reducedMotion }) {
  if (!window.THREE) return null;
  const renderer = createRenderer(canvas, isSmall);
  if (!renderer) return null;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(MIDNIGHT, 0.05);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
  addLights(scene);

  // ----- Scene objects, in story order -----
  const options = { isSmall, reducedMotion };
  const monogram = createMonogram(scene, options);
  const ground = createGround(scene, options);
  const seed = createSeed(scene);
  const sprout = createSprout(scene);
  const gateways = createGateways(scene, { renderer, layout, isSmall, ground: ground.ground });
  const brandLights = createBrandLights(scene, { layout, isSmall });
  const labels = createLabels({ data, layout, sprout, gates: gateways.gates, brandLights, isSmall });
  const parts = [monogram, ground, seed, sprout, gateways, brandLights];

  // ----- Bloom (desktop only, it is heavy on phones) -----
  let composer = null;
  let bloom = null;
  // Every bloom file must have loaded; if one is missing we simply render without bloom.
  const bloomReady = ['EffectComposer', 'RenderPass', 'ShaderPass', 'CopyShader', 'UnrealBloomPass'].every(
    (name) => THREE[name],
  );
  if (!isSmall && bloomReady) {
    try {
      composer = new THREE.EffectComposer(renderer);
      composer.addPass(new THREE.RenderPass(scene, camera));
      bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 0.8);
      composer.addPass(bloom);
    } catch (error) {
      console.warn('Bloom is off:', error);
      composer = null;
      bloom = null;
    }
  }

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = baseFov();
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(innerWidth, innerHeight);
  }
  resize();
  addEventListener('resize', resize);

  // ----- Pointer -----
  const pointerNdc = new THREE.Vector2(9, 9); // off screen until the pointer moves
  const parallaxTarget = { x: 0, y: 0 };
  const parallax = { x: 0, y: 0 };
  const raycaster = new THREE.Raycaster();
  let currentState = null;

  addEventListener(
    'pointermove',
    (event) => {
      pointerNdc.set((event.clientX / innerWidth) * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
      parallaxTarget.x = event.clientX / innerWidth - 0.5;
      parallaxTarget.y = event.clientY / innerHeight - 0.5;

      // Show a hand cursor over brand lights that have a link.
      const light = currentState && brandLights.pick(event.clientX, event.clientY, camera, currentState);
      const clickable = !!(light && light.url);
      document.body.style.cursor = clickable ? 'pointer' : '';
      if (clickable) document.getElementById('ring2')?.classList.add('big');
    },
    { passive: true },
  );

  // Click a brand light to open its website.
  addEventListener('click', (event) => {
    if (event.target.closest && event.target.closest('a,button')) return;
    const light = currentState && brandLights.pick(event.clientX, event.clientY, camera, currentState);
    if (!light || !light.url) return;
    // A real link click: opens one new tab, safely (noopener), and keeps this page.
    const link = Object.assign(document.createElement('a'), { href: light.url, target: '_blank', rel: 'noopener' });
    link.click();
  });

  // ----- Frame -----
  const look = new THREE.Vector3();
  let lastFrame = performance.now();

  function render(now, state) {
    currentState = state;
    const delta = Math.min(50, now - lastFrame) / 16.67; // 1 = one frame at 60 fps
    lastFrame = now;
    const time = now / 1000;

    // Ease the parallax toward the pointer.
    if (!reducedMotion) {
      parallax.x += (parallaxTarget.x - parallax.x) * 0.04;
      parallax.y += (parallaxTarget.y - parallax.y) * 0.04;
    }

    // Scrolling fast widens the lens and brightens the bloom a little.
    motion.smoothed += (Math.min(1, Math.abs(motion.velocity)) - motion.smoothed) * 0.08;
    const fov = baseFov() + motion.smoothed * 7;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (bloom) bloom.strength = 0.6 + motion.smoothed * 0.5;

    camera.position.set(state.camera.x + parallax.x * 0.8, state.camera.y - parallax.y * 0.5, state.camera.z);
    look.set(state.look.x + parallax.x * 0.3, state.look.y - parallax.y * 0.2, state.look.z);
    camera.lookAt(look);

    const frame = { time, delta, parallax, pointerNdc, raycaster, camera, scrollVelocity: motion.velocity };
    for (const part of parts) part.update(state, frame);
    labels.update(state, camera);

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  return { render };
}
