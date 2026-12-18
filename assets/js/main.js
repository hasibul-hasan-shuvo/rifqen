/* global gsap, ScrollTrigger */
/**
 * Rifqen website: entry point.
 *
 *   1. load data/site.json and write the text into the page
 *   2. build the 3D world (if WebGL works)
 *   3. build the scroll timeline and hook it to scrolling
 *   4. hide the loader and play the intro
 *
 * The libraries (three.js, GSAP, ScrollTrigger, Lenis) are loaded as normal
 * <script> tags in index.html, so they are globals here.
 */
import { loadSiteData, renderPanels, splitHeadingsIntoWords } from './content.js';
import { computeLayout } from './story/layout.js';
import { setupScroll } from './story/scroll.js';
import { createMotion, createStoryState } from './story/state.js';
import { buildTimeline, positionPanels } from './story/timeline.js';
import { hideLoader, paintGrain, setLoaderProgress, setupCursor, showLoaderError } from './ui/effects.js';
import { createWorld } from './world/index.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isSmall = innerWidth < 760;

/** Without GSAP the story cannot play, so show the text panels one under another. */
function showStaticPage() {
  document.documentElement.classList.add('nogl');
  document.querySelectorAll('.panel').forEach((panel) => {
    Object.assign(panel.style, {
      visibility: 'visible',
      opacity: 1,
      position: 'relative',
      transform: 'none',
      margin: '30vh auto',
      left: 'auto',
      right: 'auto',
    });
  });
  document.getElementById('hud').style.position = 'relative';
  document.getElementById('story').style.height = 'auto';
  hideLoader();
}

/** The opening: particles form the logo, then the hero text slides in. */
function playIntro(state, scroll) {
  const heroWords = '#p-hero .w>span';
  const heroRest = '#p-hero p, #p-hero .hint, #p-hero .k';
  gsap.set(heroWords, { yPercent: 110 });
  gsap.set(heroRest, { opacity: 0 });

  const begin = () => {
    scroll.start();
    gsap.to(state, {
      assemble: 1,
      duration: reducedMotion ? 0.01 : 2.8,
      ease: 'power2.inOut',
      delay: reducedMotion ? 0 : 0.3,
    });
    gsap.fromTo(
      heroWords,
      { yPercent: 110, rotate: 4 },
      { yPercent: 0, rotate: 0, duration: 1.1, stagger: 0.06, ease: 'power3.out', delay: 1.0 },
    );
    gsap.fromTo(heroRest, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.12, delay: 1.6 });
  };

  const ready = () => {
    hideLoader();
    setTimeout(begin, 300);
  };
  // Wait for the web fonts (but never more than 1.5 s) so headings don't jump.
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise((resolve) => setTimeout(resolve, 1500))]).then(ready);
}

async function start() {
  setLoaderProgress(0.35);

  let data;
  try {
    data = await loadSiteData();
  } catch (error) {
    console.error(error);
    showLoaderError('Could not load the site content. Please refresh.');
    return;
  }

  const layout = computeLayout(data);
  renderPanels(data, layout);
  splitHeadingsIntoWords();
  paintGrain();
  document.getElementById('story').style.height = `${layout.scrollHeightVh}vh`;

  if (!window.gsap || !window.ScrollTrigger) {
    showStaticPage();
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  positionPanels();
  addEventListener('resize', positionPanels);

  const state = createStoryState({ isSmall, gateCount: layout.gateCount });
  const motion = createMotion();

  let world = null;
  try {
    world = createWorld({ canvas: document.getElementById('gl'), data, layout, motion, isSmall, reducedMotion });
  } catch (error) {
    console.error('3D scene failed, showing text only:', error);
  }
  if (world) {
    let pageVisible = true;
    document.addEventListener('visibilitychange', () => {
      pageVisible = !document.hidden;
    });
    gsap.ticker.add(() => {
      if (pageVisible) world.render(performance.now(), state);
    });
  } else {
    document.documentElement.classList.add('nogl');
  }

  const timeline = buildTimeline(state, layout, { isSmall });
  const scroll = setupScroll({ timeline, layout, motion, reducedMotion });
  setupCursor({ reducedMotion });
  playIntro(state, scroll);
}

start().catch((error) => {
  // Last safety net: never leave visitors on the loading screen.
  console.error(error);
  showStaticPage();
});
