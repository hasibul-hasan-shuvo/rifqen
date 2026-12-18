/**
 * HTML labels that float next to things in the 3D world: the value names
 * beside each arch, the vision and mission words, and the brand names.
 * Each frame we project a 3D point to the screen and move the label there.
 */
import { clamp, escapeHtml as esc, smoothstep } from '../lib/helpers.js';
import { GROUND_Y } from './colors.js';

function addLabel(container, className, html) {
  const el = document.createElement('div');
  el.className = className;
  el.innerHTML = html;
  container.appendChild(el);
  return el;
}

const wordLabel = (small, big) => `<small>${esc(small)}</small>${esc(big)}`;

function brandLabel(light) {
  if (light.url) {
    // tabindex -1: keyboard users get the same link as a button in the closing card.
    return `<a href="${esc(light.url)}" target="_blank" rel="noopener" tabindex="-1"><small>${esc(light.category)}</small>${esc(light.name)}<em>Visit site</em></a>`;
  }
  return `<small>${esc(light.category)}</small>${esc(light.name)}<em class="soon">Coming soon</em>`;
}

export function createLabels({ data, layout, sprout, gates, brandLights, isSmall }) {
  const THREE = window.THREE;
  const container = document.getElementById('tags');

  // ----- Value names: two per arch, left and right -----
  const valueTags = layout.values.map((value, i) => ({
    el: addLabel(
      container,
      'tag',
      `<b>${esc(value.name)}</b><i>${esc(value.meaning)}</i>${value.description ? `<span>${esc(value.description)}</span>` : ''}`,
    ),
    gate: Math.floor(i / 2),
    x: i % 2 ? 2.75 : -2.75,
  }));

  /**
   * Word labels. Each one:
   *  stateKey  - which story value makes it appear
   *  showFrom  - how far that value must be before it fades in
   *  fadeOut   - [from, to] story time to fade it out again (or null)
   *  place     - 'right', 'left' or 'below' the point
   *  position  - function returning the 3D point
   */
  const fixed = (x, y, z) => () => new THREE.Vector3(x, y, z);
  const questions = data.mission.questions;
  const words = [
    {
      html: wordLabel('Outward', data.vision.outward.label),
      position: fixed(4.6, GROUND_Y + 0.1, 1.6),
      stateKey: 'roots',
      showFrom: 0.35,
      fadeOut: [5.0, 5.5],
      place: 'right',
    },
    {
      html: wordLabel('Upward', data.vision.upward.label),
      position: fixed(0.5, -1.2, 0),
      stateKey: 'beam',
      showFrom: 0.45,
      fadeOut: [5.0, 5.5],
      place: 'left',
    },
    ...[0, 1, 2].map((i) => ({
      html: wordLabel(`Question ${i + 1}`, questions[i].label),
      position: () => sprout.leafTip(i, new THREE.Vector3()),
      stateKey: `leaf${i + 1}`,
      showFrom: 0.4,
      fadeOut: [7.2, 7.6],
      place: 'right',
    })),
    ...brandLights.lights.map((light) => ({
      html: brandLabel(light),
      position: () => light.group.position.clone(),
      stateKey: 'brands',
      showFrom: 0.5,
      fadeOut: null,
      place: 'below',
      hidden: isSmall || brandLights.lights.length > 5, // on phones or with many brands the buttons in the card are enough
    })),
  ].map((word) => {
    const el = addLabel(container, 'wl', word.html);
    if (word.hidden) el.style.display = 'none';
    return { ...word, el };
  });

  const point = new THREE.Vector3();

  function toScreen(vector) {
    return { x: (vector.x * 0.5 + 0.5) * innerWidth, y: (-vector.y * 0.5 + 0.5) * innerHeight };
  }

  function update(state, camera) {
    const W = innerWidth;
    const H = innerHeight;

    // Value tags show while the camera passes their arch.
    for (const tag of valueTags) {
      const gate = gates[tag.gate];
      point.set(tag.x * 1.06, gate.position.y + 2.4, gate.position.z);
      const distance = camera.position.z - point.z;
      point.project(camera);
      const inView = point.z < 1 && distance > 0.8;
      const opacity = inView
        ? smoothstep(0.8, 2.2, distance) *
          (1 - smoothstep(5.5, 7, distance)) *
          smoothstep(8.3, 8.6, state.time) *
          state[`gate${tag.gate}`]
        : 0;
      tag.el.style.opacity = opacity.toFixed(3);
      if (opacity > 0) {
        const screen = toScreen(point);
        const width = tag.el.offsetWidth || 180;
        const left = screen.x + (tag.x < 0 ? -width - 18 : 18);
        tag.el.style.transform = `translate(${clamp(left, 12, W - width - 12).toFixed(1)}px,${(screen.y - 30).toFixed(1)}px)`;
      }
    }

    // Word labels.
    for (const word of words) {
      point.copy(word.position());
      point.project(camera);
      const fade = word.fadeOut ? 1 - smoothstep(word.fadeOut[0], word.fadeOut[1], state.time) : 1;
      const opacity = smoothstep(word.showFrom, 1, state[word.stateKey]) * fade * (point.z < 1 ? 1 : 0);
      word.el.style.opacity = opacity.toFixed(3);
      word.el.style.visibility = opacity > 0.01 ? 'visible' : 'hidden'; // no clicks on invisible links
      if (opacity <= 0) continue;

      const screen = toScreen(point);
      const width = word.el.offsetWidth || 160;
      let left = screen.x + 16;
      let top = screen.y - 24;
      if (word.place === 'left') left = screen.x - width - 18;
      if (word.place === 'below') {
        left = screen.x - width / 2;
        top = screen.y + 34;
      }
      word.el.style.transform = `translate(${clamp(left, 12, W - width - 12).toFixed(1)}px,${clamp(top, 60, H - 70).toFixed(1)}px)`;
    }
  }

  return { update };
}
