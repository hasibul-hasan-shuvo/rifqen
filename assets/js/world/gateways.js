/* global THREE */
/**
 * Values scene: marble gateways that rise from below, one for every two
 * values. Each has fluted columns, striped (ablaq) arch stones, a carved
 * eight-point star panel, a gold finial and a hanging lantern.
 */
import { GOLD, GROUND_Y } from './colors.js';
import { createGlow, createStarOutline, getDotTexture, marbleTexture, starTileTexture } from './textures.js';

const SINK_DEPTH = 11; // how far below the ground the arches wait

// Arch measurements (world units).
const OPENING_WIDTH = 3.0;
const SPRING_HEIGHT = 4.3; // where the arch curve starts
const DEPTH = 0.8;
const COLUMN_RADIUS = 0.3;
const OUTER_RISE = 2.45;
const INNER_RISE = 1.85;

/** Builds the shared materials once. */
function createMaterials(envMap) {
  const whiteMarble = marbleTexture(0xc9c1ae, 0x857b67);
  const navyMarble = marbleTexture(0x1d2742, 0x3d4b70);
  const panelMap = starTileTexture('#1b2540', '#c9a43a', '#F2C94C');
  const panelBump = starTileTexture('#000', '#fff');
  panelMap.repeat.set(2.2, 2.2);
  panelBump.repeat.set(2.2, 2.2);

  const standard = (options) => new THREE.MeshStandardMaterial({ envMap, envMapIntensity: 0.35, ...options });
  return {
    white: standard({ map: whiteMarble, color: 0xa8a294, roughness: 0.45, metalness: 0.05, envMapIntensity: 0.12 }),
    navy: standard({ map: navyMarble, roughness: 0.3, metalness: 0.15 }),
    gold: standard({ color: 0xe9bf45, roughness: 0.22, metalness: 1, envMapIntensity: 1.1, emissive: 0x2a1c00 }),
    panel: standard({
      map: panelMap,
      bumpMap: panelBump,
      bumpScale: 0.03,
      roughness: 0.55,
      metalness: 0.25,
      emissive: 0x0b0f1c,
    }),
    floor: standard({ map: navyMarble, roughness: 0.12, metalness: 0.2, envMapIntensity: 0.8 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xffd978,
      emissive: GOLD,
      emissiveIntensity: 0.7,
      roughness: 0.3,
      transparent: true,
      opacity: 0.92,
    }),
  };
}

/** A cylinder with shallow vertical grooves (flutes). */
function flutedColumn(radius, height, flutes = 20) {
  const geometry = new THREE.CylinderGeometry(radius, radius * 1.04, height, flutes * 4, 1, false);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    if (Math.hypot(x, z) < 1e-4) continue; // center of the caps
    const angle = Math.atan2(z, x);
    const groove = 1 - 0.07 * Math.max(0, Math.cos(angle * flutes));
    position.setX(i, x * groove);
    position.setZ(i, z * groove);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Points along a pointed (two-centered) arch: from the left spring point over to the right. */
function pointedArchPoints(width, springY, rise, segments) {
  const V = (x, y) => new THREE.Vector2(x, y);
  const left = new THREE.CubicBezierCurve(
    V(-width / 2, springY),
    V(-width / 2, springY + rise * 0.62),
    V(-width * 0.14, springY + rise * 0.9),
    V(0, springY + rise),
  );
  const right = new THREE.CubicBezierCurve(
    V(0, springY + rise),
    V(width * 0.14, springY + rise * 0.9),
    V(width / 2, springY + rise * 0.62),
    V(width / 2, springY),
  );
  return [...left.getPoints(segments), ...right.getPoints(segments).slice(1)];
}

function box(w, h, d, material, x, y, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}

function addColumns(group, m) {
  const columnX = OPENING_WIDTH / 2 + COLUMN_RADIUS + 0.02;
  const columnTop = SPRING_HEIGHT - 0.55;
  const r = COLUMN_RADIUS;

  for (const side of [-1, 1]) {
    const x = side * columnX;
    group.add(box(r * 2.6, 0.26, r * 2.6, m.white, x, 0.31)); // plinth

    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, 0.07, 10, 40), m.gold);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.set(x, 0.5, 0);
    group.add(baseRing);

    const shaftHeight = columnTop - 0.5;
    const shaft = new THREE.Mesh(flutedColumn(r, shaftHeight), m.white);
    shaft.position.set(x, 0.5 + shaftHeight / 2, 0);
    shaft.castShadow = true;
    group.add(shaft);

    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, 0.05, 8, 40), m.gold);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.set(x, columnTop, 0);
    group.add(neckRing);

    const capital = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.55, r * 1.02, 0.42, 8), m.white);
    capital.position.set(x, columnTop + 0.21, 0);
    group.add(capital);

    group.add(box(r * 3.3, 0.14, DEPTH + 0.1, m.gold, x, columnTop + 0.49)); // abacus
  }
}

function addArch(group, m) {
  const outerWidth = OPENING_WIDTH + 1.1;
  const outer = pointedArchPoints(outerWidth, SPRING_HEIGHT, OUTER_RISE, 9);
  const inner = pointedArchPoints(OPENING_WIDTH, SPRING_HEIGHT, INNER_RISE, 9);

  // Arch stones (voussoirs), alternating white and navy marble.
  for (let k = 0; k < outer.length - 1; k++) {
    const shape = new THREE.Shape([outer[k], outer[k + 1], inner[k + 1], inner[k]]);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: DEPTH,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    geometry.translate(0, 0, -DEPTH / 2);
    const stone = new THREE.Mesh(geometry, k % 2 ? m.navy : m.white);
    stone.castShadow = true;
    group.add(stone);
  }

  // Gold trims along the outer and inner edge.
  for (const [points, radius] of [
    [outer, 0.035],
    [inner, 0.03],
  ]) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x, p.y, DEPTH / 2 + 0.01)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, radius, 6), m.gold));
  }

  // Carved star panel (alfiz) framing the arch: a rectangle with the arch cut out.
  const frameWidth = outerWidth + 1.3;
  const top = SPRING_HEIGHT + OUTER_RISE + 0.55;
  const bottom = SPRING_HEIGHT - 0.1;
  const panelShape = new THREE.Shape();
  panelShape.moveTo(-frameWidth / 2, bottom);
  panelShape.lineTo(-frameWidth / 2, top);
  panelShape.lineTo(frameWidth / 2, top);
  panelShape.lineTo(frameWidth / 2, bottom);
  const cut = pointedArchPoints(outerWidth + 0.02, SPRING_HEIGHT, OUTER_RISE + 0.01, 14);
  panelShape.lineTo(cut[cut.length - 1].x, bottom);
  for (let k = cut.length - 1; k >= 0; k--) panelShape.lineTo(cut[k].x, cut[k].y);
  panelShape.lineTo(-frameWidth / 2, bottom);

  const panelGeometry = new THREE.ExtrudeGeometry(panelShape, { depth: DEPTH * 0.7, bevelEnabled: false });
  panelGeometry.translate(0, 0, -DEPTH * 0.35);
  const uv = panelGeometry.attributes.uv; // scale UVs so the star pattern is evenly sized
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / frameWidth, uv.getY(i) / frameWidth);
  group.add(new THREE.Mesh(panelGeometry, m.panel));

  group.add(box(frameWidth + 0.2, 0.16, DEPTH * 0.9, m.gold, 0, top + 0.08)); // gold frame
  group.add(box(frameWidth + 0.5, 0.22, DEPTH + 0.2, m.white, 0, top + 0.27)); // cornice
  for (const side of [-1, 1]) {
    group.add(
      box(
        0.1,
        top - SPRING_HEIGHT + 0.1,
        DEPTH * 0.8,
        m.gold,
        side * (frameWidth / 2 + 0.05),
        (top + SPRING_HEIGHT) / 2 - 0.05,
      ),
    );
  }

  // Finial on top.
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), m.gold);
  finial.position.set(0, top + 0.62, 0);
  finial.scale.y = 1.6;
  group.add(finial);
  const finialGlow = createGlow(GOLD, 0.8, 0.6);
  finialGlow.position.copy(finial.position);
  group.add(finialGlow);
}

function addLantern(group, m) {
  const archTop = SPRING_HEIGHT + INNER_RISE;
  const lanternY = archTop - 0.75;

  const chainLength = archTop - lanternY - 0.25;
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, chainLength, 4), m.gold);
  chain.position.set(0, (archTop + lanternY + 0.25) / 2 - 0.02, 0);
  group.add(chain);

  const lantern = new THREE.Group();
  lantern.position.set(0, lanternY, 0);
  lantern.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 8), m.glass));

  const topCap = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.22, 8), m.gold);
  topCap.position.y = 0.29;
  const bottomCap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 8), m.gold);
  bottomCap.rotation.x = Math.PI;
  bottomCap.position.y = -0.25;
  lantern.add(topCap, bottomCap);

  for (let k = 0; k < 8; k++) {
    const angle = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.38, 0.012), m.gold);
    rib.position.set(Math.cos(angle) * 0.16, 0, Math.sin(angle) * 0.16);
    lantern.add(rib);
  }

  const glow = createGlow(0xffd978, 0.9, 0.55);
  const light = new THREE.PointLight(0xffc85a, 0, 7, 1.6);
  lantern.add(glow, light);
  group.add(lantern);
  return { lantern, glow, light };
}

function createGateway(m) {
  const group = new THREE.Group();

  // Polished floor platform with a gold star inlay.
  const platform = box(6.4, 0.18, 3.2, m.floor, 0, 0.09);
  platform.receiveShadow = true;
  group.add(platform, box(6.8, 0.08, 3.6, m.navy, 0, 0.04));
  group.add(createStarOutline(1.1, 0.185, new THREE.LineBasicMaterial({ color: GOLD })));

  addColumns(group, m);
  addArch(group, m);
  const lantern = addLantern(group, m);

  // Soft pool of light on the floor.
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 40),
    new THREE.MeshBasicMaterial({
      map: getDotTexture(),
      color: GOLD,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.19;
  group.add(pool);

  return { group, lantern };
}

export function createGateways(scene, { renderer, layout, isSmall, ground }) {
  let envMap = null;
  if (THREE.RoomEnvironment) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    envMap = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
  }
  const materials = createMaterials(envMap);

  const gates = [];
  for (let i = 0; i < layout.gateCount; i++) {
    const gate = createGateway(materials);
    gate.group.position.set(0, GROUND_Y - SINK_DEPTH, layout.gateZ(i));
    scene.add(gate.group);
    gates.push(gate);
  }

  // Warm light under the arches, and a spotlight that casts their shadows.
  const archLight = new THREE.PointLight(GOLD, 0, 16, 1.4);
  archLight.position.set(0, -2.5, -5.5);
  scene.add(archLight);

  const spot = new THREE.SpotLight(0xffe3a3, 0, 40, 0.55, 0.6, 1.2);
  spot.position.set(-4, 6, 4);
  spot.target.position.set(0, GROUND_Y, -6);
  scene.add(spot, spot.target);
  if (!isSmall) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0008;
    ground.receiveShadow = true;
  }

  function update(state, { time }) {
    let totalRise = 0;
    gates.forEach(({ group, lantern }, i) => {
      const rise = state[`gate${i}`];
      totalRise += rise;
      group.position.y = GROUND_Y - SINK_DEPTH * (1 - rise) ** 2;

      // Lantern flicker and a gentle sway.
      const flicker = 0.9 + Math.sin(time * 7 + i * 3) * 0.05 + Math.sin(time * 13 + i) * 0.03;
      lantern.light.intensity = rise * 0.45 * flicker;
      lantern.glow.material.opacity = rise * 0.55 * flicker;
      lantern.lantern.rotation.z = Math.sin(time * 0.9 + i) * 0.04;
    });
    archLight.intensity = Math.min(2, totalRise) * 0.35;
    spot.intensity = Math.min(2, totalRise) * 0.22;
  }

  return { gates: gates.map((g) => g.group), update };
}
