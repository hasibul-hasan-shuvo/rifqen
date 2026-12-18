/* global gsap, ScrollTrigger, Lenis */
/**
 * Connects scrolling to the story:
 *  - Lenis gives smooth (eased) scrolling,
 *  - ScrollTrigger scrubs the timeline as the page scrolls,
 *  - the progress bar, chapter rail and chapter name follow along.
 */

/** Builds the chapter buttons on the right edge and returns them. */
function renderRail(chapters) {
  const rail = document.getElementById('rail');
  rail.innerHTML = chapters
    .map((chapter, i) => {
      const comingSoon = chapter.jumpTo === null;
      return `<button type="button" data-i="${i}" ${comingSoon ? 'class="soon" aria-disabled="true"' : ''}><span></span></button>`;
    })
    .join('');
  const buttons = [...rail.querySelectorAll('button')];
  // Names are set with textContent, so they never become HTML.
  buttons.forEach((button, i) => {
    button.querySelector('span').textContent = chapters[i].name;
  });
  return buttons;
}

/** Index of the chapter that is playing at story time `time`. */
function activeChapter(chapters, time) {
  let active = 0;
  chapters.forEach((chapter, i) => {
    if (chapter.start !== null && time >= chapter.start - 0.05) active = i;
  });
  return active;
}

export function setupScroll({ timeline, layout, motion, reducedMotion }) {
  const { chapters, totalBeats } = layout;
  const progressBar = document.getElementById('bar');
  const chapterName = document.getElementById('chapName');
  const railButtons = renderRail(chapters);
  railButtons[0].classList.add('on');

  // Smooth scrolling (skipped for people who prefer reduced motion).
  let lenis = null;
  if (!reducedMotion && window.Lenis) {
    lenis = new Lenis({ duration: 1.25, smoothWheel: true });
    lenis.on('scroll', (event) => {
      ScrollTrigger.update();
      motion.velocity = (event.velocity || 0) / 60;
    });
    lenis.stop(); // started by main.js once the intro begins
    gsap.ticker.add((seconds) => lenis.raf(seconds * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const trigger = ScrollTrigger.create({
    trigger: '#story',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reducedMotion ? true : 0.9,
    animation: timeline,
    onUpdate(self) {
      progressBar.style.transform = `scaleX(${self.progress.toFixed(4)})`;

      const active = activeChapter(chapters, self.progress * totalBeats);
      railButtons.forEach((button, i) => button.classList.toggle('on', i === active));

      const name = chapters[active].name;
      if (chapterName.textContent !== name) {
        chapterName.textContent = name;
        gsap.fromTo(
          '#chapName',
          { yPercent: 60, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out' },
        );
      }
    },
  });

  /** Scrolls to a story time (in beats). */
  const goTo = (time) => {
    const y = trigger.start + (trigger.end - trigger.start) * (time / totalBeats);
    if (lenis) lenis.scrollTo(y, { duration: 2.2 });
    else scrollTo({ top: y, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  railButtons.forEach((button, i) => {
    const target = chapters[i].jumpTo;
    if (target !== null) button.addEventListener('click', () => goTo(target));
  });
  document.getElementById('replay').addEventListener('click', (event) => {
    event.preventDefault();
    goTo(0);
  });

  return { goTo, start: () => lenis && lenis.start() };
}
