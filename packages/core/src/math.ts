// Scalar math helpers and a seeded random number generator.
export const TAU = Math.PI * 2;

export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Length of (x, y): Math.hypot for two numbers without its overflow guard, about 5× faster in V8 (sim hot paths). */
export const hypot = (x: number, y: number): number => Math.sqrt(x * x + y * y);

/** Deterministic sine for small simulation angles (radians). Fold to ±π/2, then evaluate the
 * degree-19 Taylor polynomial using only IEEE arithmetic. No engine-specific transcendental calls. */
export function simSin(angle: number): number {
  const a = angle - TAU * Math.round(angle / TAU);
  const t = a > Math.PI / 2 ? Math.PI - a : a < -Math.PI / 2 ? -Math.PI - a : a;
  const q = t * t;
  let p = 1;
  for (let i = 19; i >= 3; i -= 2) p = 1 - (q * p) / (i * (i - 1));
  return t * p;
}
export const simCos = (angle: number): number => simSin(Math.PI / 2 - angle);

/** Smoothstep of x between edges a and b. */
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Signed shortest angle from a to b, in (-PI, PI]. Arithmetic only: hot in sim steps (no sin / cos / atan2). */
export const angDiff = (a: number, b: number): number => {
  const d = b - a;
  return d - TAU * Math.ceil(d / TAU - 0.5);
};

/** Whether the step from t - dt to t crosses a multiple of period. */
export const crossed = (t: number, dt: number, period: number): boolean =>
  Math.floor(t / period) > Math.floor((t - dt) / period);

/**
 * Cooldown after firing (cd ≤ 0 when ready): keeps the overshoot of the last step, at most one step, so the
 * average period is exact at any step rate and an idle weapon does not fire a burst.
 */
export const rearm = (cd: number, period: number, dt: number): number => Math.max(cd, -dt) + period;

/** Interpolates angles the short way round. */
export const lerpAngle = (a: number, b: number, t: number): number => a + angDiff(a, b) * t;

/** Seeded PRNG (mulberry32): call it for numbers in [0, 1). `state` can be read and written (save / load). */
export interface Rng {
  (): number;
  state: number;
}

const INCREMENT = 0x6d2b79f5;
/** Advance a mulberry32 stream past unused samples in constant time. */
export function skipRandom(r: Rng, draws: number): void {
  r.state = (r.state + Math.imul(INCREMENT, draws)) | 0;
}

export function rng(seed: number): Rng {
  const r = (() => {
    r.state = (r.state + INCREMENT) | 0;
    const s = r.state;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  r.state = seed | 0;
  return r;
}

/** Independent streams from one seed: adding a draw in one subsystem doesn't shift the others. */
export function rngStream(seed: number, name: string): Rng {
  let h = 0x811c9dc5 ^ seed;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  return rng(h);
}
