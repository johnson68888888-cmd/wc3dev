// Player blueprint commands. Plans have no world entities, occupancy, payment or territory of their own.
import { type Footprint, footprint } from '../buildings/buildings.ts';
import { buildCheck, placeCheck } from '../buildings/tech.ts';
import { CITY } from '../data/ai.ts';
import { BDEF, BUILD_ORDER, type BuildingKey } from '../data/buildings.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { playerDeputy } from './control-state.ts';
import { keepsRoutes, sallyLane } from './deputy-routes.ts';
import { beginSites, bestSite, planAt, visibleSite } from './deputy-sites.ts';
import { homePoint, OWN, senseHome } from './own-view.ts';

export type BlueprintCmd =
  | { t: 'blueprint'; op: 'add'; key: BuildingKey; x: number; z: number }
  | { t: 'blueprint'; op: 'remove'; x: number; z: number }
  | { t: 'blueprint'; op: 'recommend' }
  | { t: 'blueprint'; op: 'accept' };

const keys = new Set<BuildingKey>(BUILD_ORDER);
export function planCheck(key: BuildingKey, fp: Footprint): string {
  const def = BDEF[key];
  if (fp.cells.includes(-1)) return why('offMap');
  const cc = homePoint();
  if (sallyLane(def, fp, cc.x, cc.z)) return why('noRoute');
  if (planAt(fp.cx, fp.cz, def.w) >= 0) return why('occupied');
  if (playerDeputy().plans.length >= CITY.maxPlans) return why('planFull');
  // A manual plan may refer to ground not yet scouted. Never reveal what is on it.
  if (!visibleSite(fp)) return '';
  return placeCheck(HUMAN, def, fp, true, true);
}

export function blueprintCheck(c: BlueprintCmd): string {
  const d = playerDeputy();
  if (c.op === 'remove') return planAt(c.x, c.z) < 0 ? why('noPlan') : '';
  if (!G.founded || d.level === 1) return why('badLevel');
  if (c.op === 'accept') return d.reviewing ? '' : why('noPlan');
  if (c.op === 'recommend' && d.reviewing) return why('planReview');
  if (c.op === 'recommend') return d.plans.length >= CITY.maxPlans ? why('planFull') : '';
  if (!keys.has(c.key)) return why('notBuilder');
  return planCheck(c.key, footprint(BDEF[c.key], c.x, c.z));
}

function append(key: BuildingKey, fp: Footprint): void {
  playerDeputy().plans.push({ key, x: fp.cx, z: fp.cz });
}

function suggest(key: BuildingKey, x: number, z: number): boolean {
  const def = BDEF[key];
  const fp = footprint(def, x, z);
  if (!visibleSite(fp) || planCheck(key, fp) || buildCheck(HUMAN, def, fp, true) || !keepsRoutes(def, fp)) return false;
  append(key, fp);
  return true;
}

/** A pair of towers astride the best approach, short wall wings in front. One bounded player request. */
function recommend(): void {
  senseHome();
  beginSites();
  const tower = bestSite('tower', CITY.slice - 1 - 2 * CITY.wallLength, 0);
  if (!tower) return;
  append('tower', tower);
  playerDeputy().reviewing = true;
  const dx = tower.cx - OWN.homeX;
  const dz = tower.cz - OWN.homeZ;
  const east = Math.abs(dx) >= Math.abs(dz);
  const x = east ? Math.sign(dx) : 0;
  const z = east ? 0 : Math.sign(dz);
  suggest('tower', OWN.homeX + (east ? dx : -dx), OWN.homeZ + (east ? -dz : dz));
  const reach = Math.max(CITY.front, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz))) + CITY.gap);
  for (let s = -1; s <= 1; s += 2)
    for (let k = 0; k < CITY.wallLength; k++) {
      const off = (Math.ceil(CITY.gap / 2) + k) * s;
      if (!suggest('wall', OWN.homeX + x * reach + z * off, OWN.homeZ + z * reach + x * off)) break;
    }
}

export function dropPlan(index: number): void {
  const d = playerDeputy();
  d.plans.splice(index, 1);
  if (!d.plans.length) d.reviewing = false;
}

export function blueprintApply(c: BlueprintCmd): void {
  switch (c.op) {
    case 'add':
      append(c.key, footprint(BDEF[c.key], c.x, c.z));
      break;
    case 'remove':
      dropPlan(planAt(c.x, c.z));
      break;
    case 'recommend':
      recommend();
      break;
    case 'accept':
      playerDeputy().reviewing = false;
      break;
  }
}
