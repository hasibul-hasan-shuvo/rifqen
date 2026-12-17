/**
 * Works out the shape of the story from the content.
 *
 * Story time is measured in "beats". With four values (two arches) the story
 * is 13 beats long and fills 1400vh of scrolling. Every extra arch adds
 * EXTRA_BEATS_PER_GATE beats, and the scroll height grows to match, so the
 * pacing feels the same whether there are 2 or 6 values.
 */

import { safeUrl } from '../lib/helpers.js';

export const MAX_VALUES = 6; // two values share one arch, three arches max
export const GATE_SPACING = 5.5; // distance between arches along the z axis
export const FIRST_GATE_Z = -3;

const BASE_BEATS = 13;
const BASE_SCROLL_VH = 1400;
const EXTRA_BEATS_PER_GATE = 1.3;

export function computeLayout(data) {
  // Visible brands only. `link` is the website to open: set only when the
  // brand is live and has a valid URL, so a URL can be prepared before launch.
  const brands = data.brands.items
    .filter((brand) => brand.visible !== false)
    .map((brand) => ({ ...brand, link: brand.status === 'coming-soon' ? '' : safeUrl(brand.url) }));
  const values = data.values.items.slice(0, MAX_VALUES);
  const gateCount = Math.max(1, Math.ceil(values.length / 2));

  // Extra beats needed for arches beyond the first two (negative for one arch).
  const extraBeats = (gateCount - 2) * EXTRA_BEATS_PER_GATE;
  const totalBeats = BASE_BEATS + extraBeats;
  const lastGateZ = FIRST_GATE_Z - (gateCount - 1) * GATE_SPACING;

  // When the brand lights scene starts.
  const brandsStart = 10.1 + extraBeats;

  /**
   * Chapters shown in the side rail.
   *  start:  when the chapter becomes active (in beats), null = not reachable yet
   *  jumpTo: where a click on the rail scrolls to
   * Brands get their own chapter each; their scenes arrive in phase 2, so for
   * now they are shown as "coming soon".
   */
  const chapters = [
    { name: 'Arrival', start: 0, jumpTo: 0 },
    { name: 'Vision', start: 1.3, jumpTo: 3.6 },
    { name: 'Mission', start: 5.0, jumpTo: 6.6 },
    { name: 'Values', start: 7.6, jumpTo: 8.4 },
    ...brands.map((brand) => ({ name: brand.name, start: null, jumpTo: null })),
    { name: 'What comes next', start: brandsStart, jumpTo: totalBeats },
  ];

  return {
    brands,
    values,
    gateCount,
    extraBeats,
    totalBeats,
    brandsStart,
    lastGateZ,
    chapters,
    scrollHeightVh: Math.round((totalBeats / BASE_BEATS) * BASE_SCROLL_VH),
    gateZ: (index) => FIRST_GATE_Z - index * GATE_SPACING,
  };
}
