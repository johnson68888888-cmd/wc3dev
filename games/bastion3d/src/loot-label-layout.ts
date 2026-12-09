// Anti-overlap vertical stacking for projected ground loot plates: bottom-most stays put, colliding plates lift up.
// Pure and allocation-free (operates on caller-owned typed arrays).

function sortDescY(ys: Float32Array, n: number, order: Int32Array): void {
  for (let i = 0; i < n; i++) order[i] = i;
  for (let i = 1; i < n; i++) {
    const idx = order[i] as number;
    const y = ys[idx] as number;
    let j = i - 1;
    while (j >= 0 && (ys[order[j] as number] as number) < y) {
      order[j + 1] = order[j] as number;
      j--;
    }
    order[j + 1] = idx;
  }
}

function liftOne(xs: Float32Array, ys: Float32Array, order: Int32Array, k: number, w: number, h: number): void {
  const i = order[k] as number;
  const xi = xs[i] as number;
  for (let pass = 0; pass < k; pass++) {
    let bumped = false;
    for (let m = 0; m < k; m++) {
      const j = order[m] as number;
      if (Math.abs(xi - (xs[j] as number)) < w && Math.abs((ys[i] as number) - (ys[j] as number)) < h) {
        ys[i] = (ys[j] as number) - h;
        bumped = true;
      }
    }
    if (!bumped) break;
  }
}

/** Separates overlapping plates in `xs[0..n-1]`, `ys[0..n-1]` by lifting higher/colliding plates by `h` px. */
export function stackLootLabels(
  xs: Float32Array,
  ys: Float32Array,
  n: number,
  w: number,
  h: number,
  order: Int32Array,
): void {
  sortDescY(ys, n, order);
  for (let k = 1; k < n; k++) liftOne(xs, ys, order, k, w, h);
}
