/**
 * The story state: plain numbers that the scroll timeline animates and the
 * 3D world reads every frame. Nothing else moves the 3D scene.
 *
 * Most values go from 0 (not started) to 1 (finished).
 */
export function createStoryState({ isSmall, gateCount }) {
  const state = {
    time: 0, // current story time in beats (see layout.js)

    // Camera position and the point it looks at.
    camera: { x: isSmall ? 0 : -3, y: isSmall ? -1.6 : 0, z: isSmall ? 11 : 10 },
    look: { x: isSmall ? 0 : -3, y: isSmall ? -1.6 : 0, z: 0 },

    assemble: 0, // particles fly in and form the Rq monogram
    dissolve: 0, // monogram breaks apart into a single seed
    seedY: 0, // height of the falling seed
    roots: 0, // roots spreading over the ground (vision: outward)
    beam: 0, // light rising from the seed (vision: upward)
    stem: 0, // sprout stem (mission)
    leaf1: 0, // the three leaves, one per mission question
    leaf2: 0,
    leaf3: 0,
    brands: 0, // brand lights appear at the end
  };

  // One "rise" value per arch: gate0, gate1, ...
  for (let i = 0; i < gateCount; i++) state[`gate${i}`] = 0;
  return state;
}

/** Shared with the scroll code so the 3D scene can react to scroll speed. */
export function createMotion() {
  return { velocity: 0, smoothed: 0 };
}
