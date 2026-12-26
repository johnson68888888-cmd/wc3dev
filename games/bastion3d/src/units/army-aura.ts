// Field soldiers carry a kind's attack-speed aura. A garrison can receive it at the tower, never project it.
import { isGiant } from '../data/lords.ts';
import { BOOST_KINDS, type UnitBoosts } from '../data/unit-boost.ts';
import type { UnitDef } from '../data/units.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SQ, solGather, solHits } from './soldier-grid.ts';
import { SOL, type Soldier } from './units.ts';

let seen: UnitBoosts | undefined;
let radius = 0;
let strongest = 0;

function refreshAura(): void {
  seen = G.unitBoosts;
  radius = 0;
  strongest = 0;
  for (const key of BOOST_KINDS) {
    radius = Math.max(radius, seen[key]?.auraRadius ?? 0);
    strongest = Math.max(strongest, seen[key]?.auraHaste ?? 0);
  }
}

/** Attack interval factor. Uses the soldier grid's scratch space, outside other queries of that grid. */
export function armyAuraAt(d: UnitDef, f: number, x: number, z: number): number {
  if (seen !== G.unitBoosts) refreshAura();
  if (!radius || f !== HUMAN || d.hero || d.summon || d.guest || isGiant(d.key)) return 1;
  SQ[0] = x;
  SQ[1] = z;
  SQ[2] = radius;
  const n = solGather();
  const hits = solHits();
  let best = 0;
  for (let k = 0; k < n; k++) {
    const s = SOL[hits[k]];
    const b = s.def.boost;
    if (!s.alive || s.f !== f || !b?.auraHaste || b.auraHaste <= best) continue;
    if ((s.x - x) ** 2 + (s.z - z) ** 2 <= (b.auraRadius ?? 0) ** 2) best = b.auraHaste;
    if (best === strongest) break;
  }
  return 1 / (1 + best);
}

/** Carriers also benefit, using the same strongest-source rule as their neighbours. */
export function armyAuraRate(s: Soldier): number {
  // A living bearer of the strongest aura already has the answer. Perches still ask at the tower.
  if (s.alive && s.f === HUMAN && seen === G.unitBoosts && strongest && s.def.boost?.auraHaste === strongest)
    return 1 / (1 + strongest);
  return armyAuraAt(s.def, s.f, s.x, s.z);
}
