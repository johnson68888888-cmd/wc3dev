// Mesh detail of a boss build: every geometry scales its segment counts by the factor the rig was built with.
let k = 1;

/** `n` segments at the current build's detail (at least 3). */
export const seg = (n: number): number => Math.max(3, Math.round(n * k));

/** Runs `build` with segment counts scaled by `detail` (1 = full; 0.5 ≈ a quarter of the triangles). */
export function withDetail<T>(detail: number, build: () => T): T {
  const prev = k;
  k = detail;
  try {
    return build();
  } finally {
    k = prev;
  }
}
