// A connected walkable perimeter preserves every existing path through a new footprint.
import { BLD, type Footprint, footprint } from '../buildings/buildings.ts';
import { buildCheck } from '../buildings/tech.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { RAISE } from '../data/horde-buildings.ts';
import { BRANCHES, INDUSTRY as I } from '../data/horde-industry.ts';
import { G } from '../sim/game-state.ts';
import { CAMP } from '../world/grid.ts';
import { safePerimeter } from './horde-space.ts';
import { HORDE_F as H } from './horde-state.ts';
import { issue } from './issue.ts';

const centres = () => BLD.filter((b) => b.alive && b.done && b.f === H && b.def.terr > 0);
export function constructColony(key: BuildingKey, branch = false): boolean {
  let best: Footprint | undefined;
  let score = Number.NEGATIVE_INFINITY;
  const def = BDEF[key];

  const need = BRANCHES.find((p) => p.temple === key)?.support;
  const origin = need && BLD.find((b) => b.f === H && b.alive && b.def.key === need);
  const nests = centres();
  const count = nests.length;
  if (!count) return false;
  const offset = G.factions[H].mem.thinks;
  const reach = need ? I.templeReach : I.siteReach;
  for (let k = 0; k < RAISE.tries * RAISE.rings; k++) {
    const b = nests[(k + offset) % count];
    const a = k * 2.399963 + offset * 0.37;
    const r = (b.def.w + def.w) / 2 + 1 + ((k * 7 + offset) % reach);
    const p = footprint(def, b.x + Math.cos(a) * r, b.z + Math.sin(a) * r);
    const dist = Math.hypot(p.cx - CAMP.x, p.cz - CAMP.z);
    if (dist < RAISE.ccGap / 2 || buildCheck(H, def, p) || !safePerimeter(key, p)) continue;
    const delta = dist - Math.hypot(b.x - CAMP.x, b.z - CAMP.z);
    const gather = origin ? Math.max(0, I.factoryRadius - Math.hypot(origin.x - p.cx, origin.z - p.cz)) : 0;
    const v =
      gather + (branch && b.def.key === 'nest' ? I.factoryRadius : 0) + positionScore(key, delta, !!b.def.lair, r);
    if (v > score) {
      best = p;
      score = v;
    }
  }
  return !!best && issue({ t: 'build', key, x: best.cx, z: best.cz, f: H }) === '';
}
function positionScore(key: BuildingKey, delta: number, core: boolean, r: number) {
  if (key === 'T05') return -delta - (core ? 10 : 0);
  const back = key.startsWith('R') || key.startsWith('T');
  return (back ? delta : key.startsWith('D') ? -delta : -Math.abs(delta)) + (core ? 4 : 0) - r * 0.1;
}
