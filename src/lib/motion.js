/** True when the visitor has asked the OS to tone animation down. */
export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * The scene is authored in a fixed 720x720 box and drawn in container query
 * units, so the whole illustration scales with its column rather than the
 * viewport. `u()` turns a design pixel into a share of the scene's width;
 * `pctX`/`pctY` place something at a design coordinate.
 */
export const SCENE = { width: 720, height: 720 }

export const u = (px) => `${(px / SCENE.width) * 100}cqw`
export const pctX = (px) => `${(px / SCENE.width) * 100}%`
export const pctY = (px) => `${(px / SCENE.height) * 100}%`
