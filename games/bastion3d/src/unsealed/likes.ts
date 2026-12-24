// What the horde has seen of the city, as each calamity would like it: whom to breed first, and from which side each
// comes. It knows only what its scouts reported (ai/horde-sense.ts).
import { rng } from '@wc3dev/core';
import { sideOf } from '../ai/horde-sense.ts';
import { horde } from '../ai/horde-state.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { type CalamityKind, KINDS } from '../data/calamity-nests.ts';
import { isMech } from '../data/sky-grid.ts';
import { G } from '../sim/game-state.ts';

type Report = NonNullable<ReturnType<typeof horde>>['industry']['reports'][number];
const WORKS: readonly BuildingKey[] = ['saw', 'dock', 'house', 'warehouse'];
/** What one building seen is worth to each. */
const LIKES: Readonly<Record<CalamityKind, (r: Report) => number>> = {
  K24: (r) => (r.wall ? 0.25 : r.fire ? 1 : 0),
  N01: (r) => (r.fire && r.range > 14 ? 1.3 : 0),
  V12: (r) => (r.key === 'barracks' || r.key === 'altar' ? 2 : r.key === 'house' ? 0.2 : 0),
  M33: (r) => (WORKS.includes(r.key) ? 0.6 : 0),
  R01: (r) => (isMech(r.key) ? 2 : r.key === 'gate' ? 1 : 0),
};
const reports = (): readonly Report[] => horde()?.industry.reports ?? [];
/** The living flesh its scouts met on a side, for her who drinks it and him who breaks ranks. */
const army = (side: number): number => {
  const seen = horde()?.army;
  return seen ? (side < 0 ? seen.reduce((a, b) => a + b, 0) : seen[side]) / 60 : 0;
};
export function likes(kind: CalamityKind, side = -1): number {
  let sum = kind === 'V12' || kind === 'R01' ? army(side) : 0;
  for (const r of reports()) if (side < 0 || sideOf(r.x, r.z) === side) sum += LIKES[kind](r);
  // the thief goes where nobody shoots
  if (kind === 'M33' && side >= 0) for (const r of reports()) if (r.fire && sideOf(r.x, r.z) === side) sum -= 0.5;
  return sum;
}
/** Kinds in the order of breeding: what is seen decides, and among equals the match's seed. */
export function order(): CalamityKind[] {
  const draw = rng(G.seed * 7919 + 77);
  const luck = KINDS.map(() => draw());
  const rank = (k: CalamityKind): number => likes(k) + luck[KINDS.indexOf(k)];
  const score = new Map(KINDS.map((k) => [k, rank(k)]));
  return [...KINDS].sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0));
}
