// Footstep numbers (view only).

/** Footsteps (footsteps.ts): one step per `stride` m walked; at most `cap` per display frame, only within `range` m of
 *  the camera's look-at point; `jump` m or more in one frame is a teleport (no steps); loudness `vol`, × `heavy` for
 *  the hero and the guard. After rain, puddles last down to `soaked`. Drier ground counts as stone where
 *  the splat map's cobble reaches `cobble`. */
export const FOOTSTEP = {
  stride: 1.7,
  cap: 5,
  range: 45,
  margin: 9,
  jump: 4,
  vol: 0.45,
  heavy: 1.6,
  soaked: 0.55,
  cobble: 0.5,
} as const;

/** Footprints (footprint-view.ts) on snow / wet ground: `max` pooled, each lives `life` s (fades in over `fadeIn`,
 *  out over the last `fadeOut`), `w` × `len` m (× `heavy` for the hero), left / right `side` m off the walking line,
 *  lifted `y` m, ink `dark` / `alpha`. Dry dirt puffs dust: [count, speed, size] per step, `heroDust` for the hero. */
export const FOOTPRINT = {
  max: 400,
  life: 40,
  fadeIn: 0.15,
  fadeOut: 12,
  w: 0.16,
  len: 0.3,
  heavy: 1.5,
  side: 0.14,
  y: 0.03,
  dark: 0.2,
  alpha: 0.55,
  dust: [1, 0.6, 0.35],
  heroDust: [3, 1, 0.6],
} as const;
