// Stagger support towers around the protected inner and outer gate shoulders.

import { DIRS4 } from '@wc3dev/rts/sim';
import { BLD } from '../buildings/buildings.ts';
import { CITY as C } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { BATTERY as B } from '../data/batteries.ts';
import { BDEF } from '../data/buildings.ts';
import { BASE_SIZE } from '../data/map.ts';
import { TECH_DEF } from '../data/research.ts';
import type { GUN_KEYS } from '../data/sky-grid.ts';
import type { SPIRE_PLAN } from '../data/spire-plan.ts';
import { STORAGE as S } from '../data/storage.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { fullness } from '../sim/storage.ts';
import { N } from '../world/grid.ts';
import { city, counts } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { fixedSite } from './deputy-sites.ts';
import { sideOf } from './horde-sense.ts';
import { hordeFull, hordeTier } from './horde-state.ts';
import { issue } from './issue.ts';
import { OWN, ownAffords } from './own-view.ts';

type Turret = 'tower' | 'frost' | 'ballista' | (typeof GUN_KEYS)[number] | (typeof SPIRE_PLAN.line)[number];
function batteries(key: Turret) {
  const a = playerDeputy().army;
  if (!a) return [];
  const scores = a.sides.map(
    (s, i) => (s.pressure ? B.weights.pressure : 0) + (i === a.front ? B.weights.priority : 0),
  );
  for (const b of BLD) {
    if (!b.alive || b.f !== HUMAN) continue;
    const side = sideOf(b.x, b.z);
    if (b.def.key === 'gate') scores[side] += B.weights.door;
    if (b.def.range) scores[side] -= b.def.key === key ? B.weights.chill : 1;
  }
  return [0, 1, 2, 3].sort((u, v) => scores[v] - scores[u]);
}

/** One gun at the shoulder of the gate that needs it most. */
export function emplace(key: Turret, phase: number): boolean {
  const d = BDEF[key];
  if (!ownAffords(d.gold, d.wood + C.wallBuffer)) return false;
  const sides = batteries(key);
  for (let j = 0; j < B.searches; j++) {
    const side = sides[Math.floor(j / 2) % 4];
    const [dx, dz] = DIRS4[side];
    const step = phase + Math.floor(j / 8);
    const band = key === 'frost' ? 1 : 0;
    const rank = B.ranks[(step + band) % B.ranks.length];
    const flank = B.fireLanes[(Math.floor(step / B.ranks.length) + step) % B.fireLanes.length] * (j % 2 ? 1 : -1);
    const x = OWN.homeX + dx * rank + dz * flank;
    const z = OWN.homeZ + dz * rank + dx * flank;
    if (fixedSite(d, x, z) && !issue({ t: 'build', key, x, z, f: HUMAN })) return true;
  }
  return false;
}

/** All the ordinary guns its tier and wave ask for stand: more money is worth more in the forge's machines. */
export const batteryFull = (): boolean =>
  counts.tower + counts.frost + counts.ballista >= Math.min(B.human[hordeTier()], B.first + G.wave * B.coldCost);

export function raiseBattery(): boolean {
  const d = playerDeputy();
  if (!d.army || G.wave < B.mobilize[hordeTier()] || !hordeFull() || counts.tower < C.firstTowers) return false;
  // A lost barracks keeps its price aside, not the whole line of guns.
  if (!counts.barracks && !ownAffords(BDEF.barracks.gold + BDEF.tower.gold, BDEF.barracks.wood + BDEF.tower.wood))
    return false;
  const bonus = fullness(HUMAN, 'gold') >= S.invest && fullness(HUMAN, 'wood') >= S.crisis ? S.towers : 0;
  if (city.wave && !city.attacked && !city.recover && !bonus) return false;
  const tier = hordeTier();
  if (N <= BASE_SIZE && tier < B.siege && ARMY.tech.some((k) => G.tech[k] < TECH_DEF[k].cost.length)) return false;
  const total = counts.tower + counts.frost + counts.ballista;
  const target = Math.min(B.human[tier] + bonus, B.first + G.wave * B.coldCost);
  if (total >= target || d.cursor % B.interval !== 0) return false;
  const turn = Math.floor(d.cursor / B.interval);
  if (counts.frost < Math.min(B.chill[tier] + bonus / 2, Math.floor(total / B.coldCost))) return emplace('frost', turn);
  if (counts.frost > counts.ballista + 1 && emplace('ballista', turn)) return true;
  return emplace('tower', turn);
}
