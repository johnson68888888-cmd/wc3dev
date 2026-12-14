// Crowded flames share their light: a pool's strength (light-pool.ts) is split by how many other pools reach its
// centre, so a field of braziers glows like a few fires instead of multiplying into a white blow-out. No DOM.

/**
 * Share of its full strength each of n flames gets: 1 / Σ_j (1 - d²)³ over the flames j within r_i of flame i
 * (d = distance / r_i, itself included). xz holds x at [stride·i] and z at [stride·i + 2]; r(i) is flame i's pool
 * radius. O(n²), run only when the flames change.
 */
export function crowdShares(xz: ArrayLike<number>, stride: number, n: number, r: (i: number) => number): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ri = r(i);
    const inv = 1 / (ri * ri);
    const x = xz[i * stride];
    const z = xz[i * stride + 2];
    let sum = 0;
    for (let j = 0; j < n; j++) {
      const d2 = ((xz[j * stride] - x) ** 2 + (xz[j * stride + 2] - z) ** 2) * inv;
      if (d2 < 1) sum += (1 - d2) ** 3;
    }
    out[i] = 1 / Math.max(1, sum);
  }
  return out;
}
