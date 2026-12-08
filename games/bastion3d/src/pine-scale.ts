// Per-pine variant and drawn scale (the detailed geometry is pre-scaled to the coarse one, so each variant needs its
// own factor): the one value the standing instance matrix and the falling copy (tree-fall.ts) both use.
export interface PineDrawn {
  variants: number[];
  /** Drawn scale of each pine: its own scale times its variant's factor. */
  s: number[];
}

export function pineDrawn(list: readonly { s: number }[], k: readonly number[]): PineDrawn {
  const variants = list.map((_, j) => j % k.length);
  return { variants, s: list.map((t, j) => t.s * k[variants[j]]) };
}

/** The standing record's variant and scale for pine `id`: the same scale its instance matrix is built with. */
export function pineStanding(d: PineDrawn, id: number): { kind: number; s: number } {
  return { kind: d.variants[id], s: d.s[id] };
}
