// Scalar math helpers and a seeded random number generator.
export const TAU = Math.PI * 2;

export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Smoothstep of x between edges a and b. */
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Signed shortest angle from a to b, in (-PI, PI]. */
export const angDiff = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Seeded PRNG (mulberry32). Returns a function yielding numbers in [0, 1). */
export function rng(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
