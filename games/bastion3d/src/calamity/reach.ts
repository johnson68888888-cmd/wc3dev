// Seeing a calamity through another lens than its own: what it keeps in its metres is told again in the new ones, and
// back. The smaller ones reach further on a map than their size says: they plan and land their lesser moves so.
import { GREAT, LONGER } from '../data/calamity-war.ts';
import type { Calamity } from './calamity.ts';
import { as } from './hand.ts';
import { type Lens, matchLens, ownX, ownZ, through, worldX, worldZ } from './lens.ts';
import { preyOf } from './prey.ts';

interface Point {
  x: number;
  z: number;
}
type Keeps = Calamity & { left?: Point; gate?: Point; drinks?: Point[] };
/** Tells every place m keeps in the metres of `to`, which it had in those of `from`. */
export function recast(m: Calamity, from: Lens, to: Lens): void {
  const { left, gate, drinks = [], mark, home, aim } = m as Keeps;
  const points = [m, home, aim, left, gate, mark, ...drinks].filter((p): p is Point => !!p);
  const world = through(from, () => points.map((p) => [worldX(p.x), worldZ(p.z)]));
  const [px, pz] = through(from, () => [worldX(m.px), worldZ(m.pz)]);
  through(to, () => {
    for (const [i, p] of points.entries()) [p.x, p.z] = [ownX(world[i][0]), ownZ(world[i][1])];
    [m.px, m.pz] = [ownX(px), ownZ(pz)];
  });
}
/** Runs `run` as if m were as great as `lens` says; its body keeps its size. */
export function reachThrough<T>(m: Calamity, lens: Lens, run: () => T): T {
  const own = m.hand.lens;
  if (lens.k === own.k && lens.x === own.x && lens.z === own.z) return run();
  recast(m, own, lens);
  m.reach = lens.k / own.k;
  try {
    return as({ ...m.hand, lens }, run);
  } finally {
    m.reach = 1;
    recast(m, lens, own);
  }
}
const isWide = (m: Calamity): boolean => !!m.duty && !m.den && LONGER.forms.has(m.form);
/** The lens m's running move lands through. */
export function reaching<T>(m: Calamity, run: () => T): T {
  const wide = isWide(m) && m.clip in m.nature.moves && !GREAT.has(m.clip);
  return wide ? reachThrough(m, matchLens(m.nature.scale * LONGER.by), run) : run();
}
/** Its best move now: a great one by its own size, else a lesser one by its longer reach. */
export function choice(m: Calamity): string | undefined {
  const { mark } = m;
  if (!mark) return undefined;
  const move = m.choose(mark);
  if (!isWide(m) || (move && GREAT.has(move))) return move;
  return reachThrough(m, matchLens(m.nature.scale * LONGER.by), () => {
    const wide = preyOf(mark.key);
    return wide && m.choose(wide);
  });
}
