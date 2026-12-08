// Boss impact crater numbers (view only).

/** Craters (crater-view.ts): `max` pooled in a ring buffer, each lives `life` s (fades in over `fadeIn`, out over the
 *  last `fadeOut`), drawn `y` m above the ground; the disc is `rim` (fraction of the radius) wide at the dark edge;
 *  `dark` / `alpha` ink of the rim and the inner disc, `crack` ink of the cracks, `crackScale` crack cells across. */
export const CRATER = {
  max: 24,
  life: 180,
  fadeIn: 0.25,
  fadeOut: 40,
  y: 0.04,
  rim: 0.22,
  dark: 0.08,
  alpha: 0.8,
  inner: 0.45,
  crack: 0.02,
  crackScale: 3.2,
} as const;

/** Ring-buffer slot of the n-th crater (0-based) in a pool of `max`. */
export function craterSlot(n: number, max: number = CRATER.max): number {
  return n % max;
}

/** Decal radius in m of a crater made by an impact of `radius` m, played at `size`. */
export function craterRadius(radius: number, size: number): number {
  return radius * size;
}

/** Slots drawn after `n` craters were stamped into a pool of `max`. */
export function craterCount(n: number, max: number = CRATER.max): number {
  return Math.min(n, max);
}
