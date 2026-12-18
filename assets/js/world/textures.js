/* global THREE */
/**
 * Textures drawn in code (no image files): the soft glow dot, marble and the
 * carved eight-point star pattern used on the arches.
 */
import { lerp } from '../lib/helpers.js';

/** Draws on a canvas and returns it as a repeating texture. */
export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

let dotTexture = null;

/** A white radial gradient. Used for particles, glows and light pools. */
export function getDotTexture() {
  if (!dotTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.3, 'rgba(255,255,255,.55)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    dotTexture = new THREE.CanvasTexture(canvas);
  }
  return dotTexture;
}

/** A glowing sprite that always faces the camera. */
export function createGlow(color, size, opacity) {
  const material = new THREE.SpriteMaterial({
    map: getDotTexture(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(size, size, 1);
  return sprite;
}

// ---------------------------------------------------------------------------
// Marble: value noise bent into veins.
// ---------------------------------------------------------------------------

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function valueNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const bottom = lerp(hash(xi, yi), hash(xi + 1, yi), u);
  const top = lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u);
  return lerp(bottom, top, v);
}

/** Fractal noise: four layers of value noise. */
function fractalNoise(x, y) {
  let sum = 0;
  let frequency = 1;
  let amplitude = 0.5;
  for (let octave = 0; octave < 4; octave++) {
    sum += valueNoise(x * frequency, y * frequency) * amplitude;
    frequency *= 2;
    amplitude *= 0.5;
  }
  return sum;
}

export function marbleTexture(baseColor, veinColor, size = 256) {
  const base = new THREE.Color(baseColor);
  const vein = new THREE.Color(veinColor);
  return canvasTexture(size, size, (ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const warp = fractalNoise(x / 40, y / 40);
        const stripe = Math.abs(Math.sin(((x / w) * 3 + (y / h) * 1.5 + warp * 3.2) * Math.PI));
        const veinAmount = Math.pow(1 - stripe, 7) * 0.85 + (fractalNoise(x / 9, y / 9) - 0.5) * 0.12;
        const i = (y * w + x) * 4;
        image.data[i] = lerp(base.r, vein.r, veinAmount) * 255;
        image.data[i + 1] = lerp(base.g, vein.g, veinAmount) * 255;
        image.data[i + 2] = lerp(base.b, vein.b, veinAmount) * 255;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  });
}

// ---------------------------------------------------------------------------
// Carved eight-point star tiling (for the panel framing each arch).
// ---------------------------------------------------------------------------

export function starTileTexture(background, lineColor, dotColor) {
  return canvasTexture(256, 256, (ctx, w) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, w);

    const starPath = (cx, cy, radius) => {
      ctx.beginPath();
      for (let k = 0; k < 16; k++) {
        const angle = (k * Math.PI) / 8 - Math.PI / 2;
        const r = k % 2 ? radius * 0.62 : radius;
        ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      }
      ctx.closePath();
    };

    // Big stars on the corners and in the middle.
    ctx.lineWidth = 5;
    ctx.strokeStyle = lineColor;
    const starCenters = [
      [0, 0],
      [w, 0],
      [0, w],
      [w, w],
      [w / 2, w / 2],
    ];
    starCenters.forEach(([x, y]) => {
      starPath(x, y, w * 0.3);
      ctx.stroke();
    });

    // Small diamonds between them.
    ctx.lineWidth = 3;
    [
      [w / 2, 0],
      [0, w / 2],
      [w, w / 2],
      [w / 2, w],
    ].forEach(([x, y]) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-w * 0.11, -w * 0.11, w * 0.22, w * 0.22);
      ctx.restore();
    });

    // Gold dots in the star centers.
    if (dotColor) {
      ctx.fillStyle = dotColor;
      starCenters.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  });
}

/** Two crossed squares on the ground: the eight-point star outline. */
export function createStarOutline(radius, y, material) {
  const group = new THREE.Group();
  for (const rotation of [0, Math.PI / 4]) {
    const points = [0, 1, 2, 3, 4].map((k) => {
      const angle = rotation + (k * Math.PI) / 2;
      return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    });
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material.clone()));
  }
  return group;
}
