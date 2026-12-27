// Field soldiers carry a kind's attack-speed aura. A garrison can receive it at the tower, never project it.
import { isGiant } from '../data/lords.ts';
import { BOOST_KINDS, type UnitBoosts } from '../data/unit-boost.ts';
import type { UnitDef } from '../data/units.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { auraLayers, auraSource } from './aura-grid.ts';
import { SQ, solGather, solHits } from './soldier-grid.ts';
import { SOL, type Soldier } from './units.ts';

let seen: UnitBoosts | undefined;
let radius = 0;
let strongest = 0;
// A valid carrier of the strongest aura proves the result without a new scan. Never reuse its old rate or
// position: the carrier can move, die, switch faction, lose its aura or have its slot taken by another soldier.
const carriers = new WeakMap<Soldier, Soldier>();

function refreshAura(): void {
  seen = G.unitBoosts;
  auraLayers(seen);
  radius = 0;
  strongest = 0;
  for (const key of BOOST_KINDS) {
    radius = Math.max(radius, seen[key]?.auraRadius ?? 0);
    strongest = Math.max(strongest, seen[key]?.auraHaste ?? 0);
  }
}

function affected(d: UnitDef, f: number): boolean {
  return f === HUMAN && !d.hero && !d.summon && !d.guest && !isGiant(d.key);
}

/** Attack interval factor. Uses the soldier grid's scratch space, outside other queries of that grid. */
export function armyAuraAt(d: UnitDef, f: number, x: number, z: number, recipient?: Soldier): number {
  if (seen !== G.unitBoosts) refreshAura();
  if (!radius || !affected(d, f)) return 1;
  let slot = auraSource(x, z, radius);
  if (slot === -2) slot = nearbyBearer(x, z);
  if (slot < 0) return 1;
  const source = SOL[slot];
  const v = source.def.boost?.auraHaste ?? 0;
  if (recipient && v === strongest) carriers.set(recipient, source);
  return 1 / (1 + v);
}

function nearbyBearer(x: number, z: number): number {
  SQ[0] = x;
  SQ[1] = z;
  SQ[2] = radius;
  const n = solGather();
  const hits = solHits();
  let best = 0;
  let slot = -1;
  for (let k = 0; k < n; k++) {
    const s = SOL[hits[k]];
    const b = s.def.boost;
    if (!s.alive || s.f !== HUMAN || !b?.auraHaste || b.auraHaste <= best) continue;
    if ((s.x - x) ** 2 + (s.z - z) ** 2 > (b.auraRadius ?? 0) ** 2) continue;
    slot = hits[k];
    best = b.auraHaste;
    if (best === strongest) break;
  }
  return slot;
}

/** Carriers also benefit, using the same strongest-source rule as their neighbours. */
export function armyAuraRate(s: Soldier): number {
  // A living bearer of the strongest aura already has the answer. Perches still ask at the tower.
  if (s.alive && s.f === HUMAN && seen === G.unitBoosts && strongest) {
    if (s.def.boost?.auraHaste === strongest) return 1 / (1 + strongest);
    const c = carriers.get(s);
    if (
      c?.alive &&
      affected(s.def, s.f) &&
      c.f === s.f &&
      SOL[c.slot] === c &&
      c.def.boost?.auraHaste === strongest &&
      (c.x - s.x) ** 2 + (c.z - s.z) ** 2 <= (c.def.boost.auraRadius ?? 0) ** 2
    )
      return 1 / (1 + strongest);
  }
  return armyAuraAt(s.def, s.f, s.x, s.z, s);
}
