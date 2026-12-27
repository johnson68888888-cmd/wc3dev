// Executed in the page after freezing the battle. Check the actual indirect triangles against every CPU cell.
export async function terrainCheck(): Promise<{ terrain: number; full: number }> {
  const f = await window.__dbg.terrain();
  if (!f) throw Error('Terrain culling inactive');
  const { indices, side, block, params, xyz } = f;
  const marked = new Uint8Array(side * side);
  for (let i = 0; i < indices.length; i += 6) {
    const a = indices[i];
    if (a >= side * (side - 1) || a % side === side - 1 || marked[a]++)
      throw Error('Duplicate or invalid terrain cell');
    const ref = [a, a + side, a + 1, a + 1, a + side, a + side + 1];
    for (let k = 0; k < 6; k++) if (indices[i + k] !== ref[k]) throw Error('Wrong terrain diagonal or winding');
  }
  function distance(x: number, y: number, dx: number, dy: number) {
    // Recompute a bounding box from all vertices, including shared edges and ragged borders.
    const lo = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
    const hi = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (let j = y; j <= y + dy; j++)
      for (let i = x; i <= x + dx; i++) {
        for (let k = 0; k < 3; k++) {
          const v = xyz[(j * side + i) * 3 + k];
          lo[k] = Math.min(v, lo[k]);
          hi[k] = Math.max(v, hi[k]);
        }
      }
    let d = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 24; i += 4) {
      let v = params[i + 3];
      for (let k = 0; k < 3; k++) v += Math.max(params[i + k] * hi[k], params[i + k] * lo[k]);
      d = Math.min(v, d);
    }
    return d;
  }
  function check(x: number, y: number) {
    const dx = Math.min(side - 1 - x, block);
    const dy = Math.min(side - 1 - y, block);
    const d = distance(x, y, dx, dy);
    const bit = marked[y * side + x];
    if (bit ? d < -0.0102 : d > -0.0098) throw Error(`Culling error block ${x},${y} distance ${d} bit ${bit}`);
    for (let j = y; j < y + dy; j++)
      for (let i = x; i < x + dx; i++) {
        if (marked[j * side + i] !== bit) throw Error('Hole in terrain');
      }
  }
  for (let j = 0; j < side - 1; j += block) for (let i = 0; i < side - 1; i += block) check(i, j);
  return { terrain: indices.length / 3, full: (side - 1) ** 2 * 2 };
}
