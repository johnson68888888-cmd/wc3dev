// Anti-overlap vertical stacking for projected ground loot plates: caller passes plates in a fixed invariant order
// (tier DESC, id ASC) so camera pan / zoom / shake / hover never flip stack order. Uses real per-plate widths plus
// optional horizontal hysteresis (`pad`) to prevent 1 px boundary oscillation. Pure and allocation-free.

/** Horizontal overlap test between plate `i` and already-placed plate `j` using their half-widths plus hysteresis. */
function hitsX(xi: number, wi: number, xj: number, wj: number, pad: number): boolean {
  return Math.abs(xi - xj) < (wi + wj) * 0.5 + pad;
}

function liftOne(xs: Float32Array, ys: Float32Array, ws: Float32Array, pads: Float32Array, k: number, h: number): void {
  const xi = xs[k] as number;
  const wi = ws[k] as number;
  const pad = pads[k] as number;
  for (let pass = 0; pass < k; pass++) {
    let bumped = false;
    for (let j = 0; j < k; j++) {
      if (hitsX(xi, wi, xs[j] as number, ws[j] as number, pad) && Math.abs((ys[k] as number) - (ys[j] as number)) < h) {
        ys[k] = (ys[j] as number) - h;
        bumped = true;
      }
    }
    if (!bumped) break;
  }
}

/** Separates overlapping plates in `xs[0..n-1]`, `ys[0..n-1]` in caller-provided stable order by lifting colliding
 *  later plates upward by `h` px. `ws` holds each plate's width; `pads` holds extra horizontal hysteresis (px). */
export function stackLootLabels(
  xs: Float32Array,
  ys: Float32Array,
  ws: Float32Array,
  pads: Float32Array,
  n: number,
  h: number,
): void {
  for (let k = 1; k < n; k++) liftOne(xs, ys, ws, pads, k, h);
}
