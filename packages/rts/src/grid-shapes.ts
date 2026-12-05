// Cell sets on an n × n grid: a 4-connected line between two cells, the cells of a disc.

/**
 * Cells of a 4-connected line from (ax, az) to (bx, bz), both ends included, as x, z pairs into `out`; stops after
 * `max` cells. Returns the count. Steps alternate the way a straight line between the cell centres crosses them.
 */
export function line4(ax: number, az: number, bx: number, bz: number, out: Int32Array, max = out.length >> 1): number {
  const dx = Math.abs(bx - ax);
  const dz = Math.abs(bz - az);
  const sx = Math.sign(bx - ax);
  const sz = Math.sign(bz - az);
  let x = ax;
  let z = az;
  let ix = 0;
  let iz = 0;
  let n = 0;
  out[n++] = x;
  out[n++] = z;
  while ((ix < dx || iz < dz) && n < max * 2) {
    if (iz >= dz || (ix < dx && (0.5 + ix) / dx < (0.5 + iz) / dz)) {
      x += sx;
      ix++;
    } else {
      z += sz;
      iz++;
    }
    out[n++] = x;
    out[n++] = z;
  }
  return n / 2;
}

/** Calls fn(c) for each cell of an n × n grid with dx² + dz² ≤ r² from (ix, iz), row by row (z, then x, ascending). */
export function eachDiscCell(n: number, ix: number, iz: number, r: number, fn: (c: number) => void): void {
  const rr = r * r;
  const k = Math.floor(r);
  for (let dz = -k; dz <= k; dz++) {
    const z = iz + dz;
    if (z < 0 || z >= n) continue;
    for (let dx = -k; dx <= k; dx++) {
      const x = ix + dx;
      if (dx * dx + dz * dz > rr || x < 0 || x >= n) continue;
      fn(z * n + x);
    }
  }
}
