/* global gsap */
/**
 * Small page effects that are not part of the 3D world:
 * film grain, the loading ring, the gold cursor and magnetic buttons.
 */

/** Paints a tile of random grey noise and uses it as the grain overlay. */
export function paintGrain() {
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const grey = Math.random() * 255;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = grey;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  document.getElementById('grain').style.backgroundImage = `url(${canvas.toDataURL()})`;
}

const RING_LENGTH = 176; // circumference of the loader circle (2πr, r = 28)

/** Sets the loader ring between 0 (empty) and 1 (full). */
export function setLoaderProgress(fraction) {
  document.getElementById('ring').style.strokeDashoffset = (RING_LENGTH * (1 - fraction)).toFixed(1);
}

export function showLoaderError(message) {
  const label = document.getElementById('lt');
  if (label) label.textContent = message;
}

export function hideLoader() {
  document.getElementById('load').classList.add('done');
}

/**
 * Gold dot cursor with a trailing ring, plus buttons that lean toward the
 * pointer. Only on devices with a real mouse, and never with reduced motion.
 */
export function setupCursor({ reducedMotion }) {
  if (reducedMotion || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.documentElement.classList.add('cc');

  const dot = document.getElementById('cur');
  const ring = document.getElementById('ring2');
  let x = innerWidth / 2;
  let y = innerHeight / 2;
  let ringX = x;
  let ringY = y;

  addEventListener(
    'pointermove',
    (event) => {
      x = event.clientX;
      y = event.clientY;
      dot.style.transform = `translate(${x}px,${y}px)`;
      const overLink = event.target.closest && event.target.closest('a,button');
      ring.classList.toggle('big', !!overLink);
    },
    { passive: true },
  );

  // The ring follows the dot with a little delay.
  gsap.ticker.add(() => {
    ringX += (x - ringX) * 0.18;
    ringY += (y - ringY) * 0.18;
    ring.style.transform = `translate(${ringX.toFixed(1)}px,${ringY.toFixed(1)}px)`;
  });

  // Magnetic buttons.
  document.querySelectorAll('.mag, #rail button:not(.soon)').forEach((el) => {
    el.addEventListener('pointermove', (event) => {
      const box = el.getBoundingClientRect();
      gsap.to(el, {
        x: (event.clientX - box.left - box.width / 2) * 0.3,
        y: (event.clientY - box.top - box.height / 2) * 0.3,
        duration: 0.4,
        ease: 'power3.out',
      });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1,.4)' }));
  });
}
