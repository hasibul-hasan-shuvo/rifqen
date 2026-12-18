/* global gsap */
/**
 * The scroll timeline. Scrolling scrubs this GSAP timeline, and the timeline
 * changes the story state (see state.js) and fades the text panels.
 *
 * All positions below are story beats (see layout.js). Read it top to bottom
 * as the script of the film.
 */

/** Positions panels: centered ones (.c) on x, and vertically centered unless low. */
export function positionPanels() {
  document.querySelectorAll('.panel').forEach((panel) => {
    const isLow = panel.classList.contains('low') || (panel.classList.contains('mlow') && innerWidth <= 760);
    gsap.set(panel, {
      xPercent: panel.classList.contains('c') ? -50 : 0,
      yPercent: isLow ? 0 : -50,
    });
  });
}

export function buildTimeline(state, layout, { isSmall }) {
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  const { extraBeats: extra, gateCount, lastGateZ, totalBeats } = layout;

  /**
   * Fades a text panel in at `inAt` and out at `outAt` (null = never).
   * Heading words slide up one after another as the panel appears.
   */
  const showPanel = (id, inAt, outAt, duration = 0.35) => {
    const el = document.getElementById(id);
    if (inAt !== null) {
      tl.fromTo(
        el,
        { autoAlpha: 0, y: 40 },
        { autoAlpha: 1, y: 0, duration, ease: 'power2.out', immediateRender: false },
        inAt,
      );
      const words = el.querySelectorAll('.w>span');
      if (words.length) {
        tl.fromTo(
          words,
          { yPercent: 110, rotate: 4 },
          { yPercent: 0, rotate: 0, duration: 0.3, stagger: 0.035, ease: 'power3.out', immediateRender: false },
          inAt + 0.05,
        );
      }
    }
    if (outAt !== null) tl.to(el, { autoAlpha: 0, y: -40, duration, ease: 'power2.in' }, outAt);
  };

  // The clock: state.time follows the scroll position exactly.
  tl.to(state, { time: totalBeats, duration: totalBeats }, 0);

  // --- Arrival → Name → Intention: the monogram dissolves into a seed that falls.
  tl.to(state, { dissolve: 1, duration: 1.1 }, 0.9);
  tl.to(state, { seedY: -6, duration: 1.0, ease: 'power2.in' }, 2.0);
  tl.to(state.camera, { x: 0, y: -1.6, z: 7.5, duration: 1.8, ease: 'power1.inOut' }, 1.2);
  tl.to(state.look, { x: 0, y: -6, z: 0, duration: 1.8, ease: 'power1.inOut' }, 1.2);

  // --- Vision: roots spread outward to people, a light rises upward to Allah.
  tl.to(state, { roots: 1, duration: 1.6, ease: 'power1.in' }, 3.1);
  tl.to(state.camera, { x: 5.2, y: -2.6, z: 7.2, duration: 2.0, ease: 'power1.inOut' }, 3.0);
  tl.to(state.look, { x: 0, y: -3.2, z: 0, duration: 2.0, ease: 'power1.inOut' }, 3.0);
  tl.to(state, { beam: 1, duration: 1.0, ease: 'power2.out' }, 4.2);

  // --- Mission: a sprout grows with three leaves, one per question.
  tl.to(
    state.camera,
    { x: isSmall ? 1.2 : 1.4, y: isSmall ? -4.6 : -4.3, z: isSmall ? 4.6 : 3.7, duration: 1.0, ease: 'power2.inOut' },
    5.2,
  );
  tl.to(
    state.look,
    { x: isSmall ? 0 : -1.5, y: isSmall ? -5.9 : -4.6, z: 0, duration: 1.0, ease: 'power2.inOut' },
    5.2,
  );
  tl.to(state, { stem: 1, duration: 0.7, ease: 'power2.out' }, 5.5);
  tl.to(state, { leaf1: 1, duration: 0.5 }, 6.0);
  tl.to(state, { leaf2: 1, duration: 0.5 }, 6.45);
  tl.to(state, { leaf3: 1, duration: 0.5 }, 6.9);

  // --- Values: the arches rise and the camera flies through them.
  tl.to(state.camera, { x: 0, y: -2.6, z: 7.4, duration: 1.0, ease: 'power2.inOut' }, 7.5);
  tl.to(state.look, { x: 0, y: -2.4, z: -8, duration: 1.0, ease: 'power2.inOut' }, 7.5);
  for (let i = 0; i < gateCount; i++) {
    // The first two arches rise together; later ones rise as the camera reaches them.
    const riseAt = i < 2 ? 7.7 + i * 0.4 : 8.8 + (i - 1) * 1.3;
    tl.to(state, { [`gate${i}`]: 1, duration: 0.8, ease: 'power3.out' }, riseAt);
  }
  tl.to(state.camera, { y: -2.2, z: lastGateZ - 3, duration: 2.6 + extra, ease: 'power1.inOut' }, 8.8);
  tl.to(state.look, { y: -2.4, z: -24 - extra * 4, duration: 2.6 + extra, ease: 'power1.inOut' }, 8.8);

  // --- Brands: the brand lights appear beyond the last arch.
  tl.to(state, { brands: 1, duration: 1.6, ease: 'power1.out' }, 10.2 + extra);
  tl.to(state.camera, { z: lastGateZ - 7, duration: 1.6, ease: 'power1.out' }, 10.2 + extra);
  tl.to(state.look, { y: -1.6, duration: 1.6, ease: 'power1.out' }, 10.2 + extra);

  // --- Text panels (id, fade in, fade out).
  showPanel('p-hero', null, 0.35);
  showPanel('p-name', 0.45, 1.45);
  showPanel('p-seed', 1.75, 2.85);
  showPanel('p-vision', 3.05, 5.05);
  tl.to('#v1', { opacity: 1, duration: 0.25 }, 3.5);
  tl.to('#v2', { opacity: 1, duration: 0.25 }, 4.4);
  showPanel('p-qs', 5.35, 7.35);
  document.querySelectorAll('.qs li').forEach((li, i) => {
    tl.to(li, { opacity: 1, duration: 0.2 }, 6.1 + i * 0.45);
  });
  showPanel('p-values', 7.75, 8.75);
  showPanel('p-end', 10.7 + extra, null);

  // Make sure the timeline is exactly as long as the story.
  tl.set({}, {}, totalBeats);
  return tl;
}
