// The deputy and the towers of the arcane court, once it holds their college.
import { hasCollege, spireNeed } from '../buildings/contracts.ts';
import type { SpireKey } from '../data/arcane-spires.ts';
import { BDEF } from '../data/buildings.ts';
import { SPIRE_PLAN as P } from '../data/spire-plan.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { emplace } from './battery.ts';
import { city, counts } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { hordeTier } from './horde-state.ts';
import { pays, settle } from './mech-plan.ts';

const may = (key: SpireKey): boolean => !spireNeed(HUMAN, BDEF[key]);
/** What to raise next, best first. */
function wanted(): SpireKey[] {
  const n = P.line.reduce((sum, k) => sum + counts[k], 0);
  const list: SpireKey[] = P.works.filter(([from, key]) => n >= from && !counts[key] && may(key)).map(([, key]) => key);
  const next = P.line[n % P.line.length];
  if (n < P.spires[hordeTier()] + Math.floor(G.wave / P.grow) && may(next)) list.push(next);
  return list;
}
function raise(key: SpireKey, turn: number): boolean {
  if (!pays(key)) return false;
  const gun = P.line.find((k) => k === key);
  return (!!gun && emplace(gun, turn)) || settle(key, turn);
}
/** One order for the spires. */
export function raiseSpires(): boolean {
  const d = playerDeputy();
  if (!d.army || !hasCollege() || counts.tower < P.towers || !counts.barracks || city.recover) return false;
  if (d.cursor % P.interval !== P.turn || (city.wave && !city.attacked)) return false;
  const turn = Math.floor(d.cursor / P.interval);
  return wanted().some((key) => raise(key, turn));
}
