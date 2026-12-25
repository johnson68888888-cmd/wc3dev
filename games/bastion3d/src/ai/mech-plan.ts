// The deputy and the sky forge's machines: it feeds the grid before it adds to it, sets guns at the gates like its own
// towers, and starts the overloaders when the towers round them are in a fight.
import { BLD } from '../buildings/buildings.ts';
import { hasWorks, holdsSite, mechNeed } from '../buildings/contracts.ts';
import type { SpireKey } from '../data/arcane-spires.ts';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
import { MECH_PLAN as P } from '../data/mech-plan.ts';
import { GUN_KEYS, type MechKey, OVERLOAD, SHRINE_POWER } from '../data/sky-grid.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { mechOf, WORKS } from '../sky/grid.ts';
import { TOWERS } from '../sky/roster.ts';
import { batteryFull, emplace } from './battery.ts';
import { city, counts } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { fixedSite } from './deputy-sites.ts';
import { sideOf } from './horde-sense.ts';
import { hordeTier } from './horde-state.ts';
import { issue } from './issue.ts';
import { OWN, ownAffords } from './own-view.ts';

/** Current left over once everything standing, rising or switched on is fed. */
function spare(): number {
  let sum = holdsSite('sky-shrine') ? SHRINE_POWER : 0;
  for (const b of BLD) if (b.alive && b.f === HUMAN && b.def.mech) sum += b.def.mech.power;
  return sum;
}
const may = (key: MechKey): boolean => !mechNeed(HUMAN, BDEF[key]);
export const pays = (key: MechKey | SpireKey): boolean => ownAffords(BDEF[key].gold, BDEF[key].wood);
const guns = (): number => GUN_KEYS.reduce((n, k) => n + counts[k], 0);

/** What to raise next, best first: a great machine whose turn it is, then the next gun in line. */
function wanted(): MechKey[] {
  const n = guns();
  const list: MechKey[] = [];
  for (const [from, key] of P.works) if (n >= from && !counts[key] && may(key)) list.push(key);
  const line = P.line.filter(may);
  if (line.length && n < P.guns[hordeTier()] + Math.floor(G.wave / P.grow)) list.push(line[n % line.length]);
  return list;
}
/** Away from the side the horde presses hardest: what stands outside the walls there falls again and again. */
const quiet = (x: number, z: number): boolean => sideOf(x, z) !== playerDeputy().army?.front;
/** The plants need more room than the city's plots have: sweeps the ground round it, a few spots a think. */
export function settle(key: MechKey | SpireKey, turn: number): boolean {
  if (!pays(key)) return false;
  const def: BuildingDef = BDEF[key];
  for (let k = 0; k < P.looks; k++) {
    const n = turn * P.looks + k;
    const r = P.rings[n % P.rings.length];
    const [x, z] = [OWN.homeX + Math.cos(n * P.sweep) * r, OWN.homeZ + Math.sin(n * P.sweep) * r];
    if (quiet(x, z) && fixedSite(def, x, z) && !issue({ t: 'build', key, x, z, f: HUMAN })) return true;
  }
  return false;
}
/** What `key` waits for: a plant when the grid could not feed it, otherwise itself. */
function next(key: MechKey): MechKey {
  const { mech }: BuildingDef = BDEF[key];
  if (spare() + (mech?.power ?? 0) >= P.spare) return key;
  return P.plants.find((k) => may(k) && pays(k)) ?? P.plants[P.plants.length - 1];
}
function raise(key: MechKey, turn: number): boolean {
  const gun = GUN_KEYS.find((k) => k === key);
  return (!!gun && emplace(gun, turn)) || settle(key, turn);
}
/** Keeps the price of `key` out of the reach of whatever else the city wants this think. */
function saveFor(key: MechKey): void {
  OWN.gold = Math.max(0, OWN.gold - BDEF[key].gold);
  OWN.wood = Math.max(0, OWN.wood - BDEF[key].wood);
}
/** One order for the machines. */
export function raiseMachines(): boolean {
  const d = playerDeputy();
  if (!d.army || !hasWorks() || counts.tower < P.towers || !counts.barracks || city.recover) return false;
  const list = wanted().map(next);
  if (!list.length) return false;
  const turn = Math.floor(d.cursor / P.interval);
  if (d.cursor % P.interval === 0 && (!city.wave || city.attacked) && list.some((key) => raise(key, turn))) return true;
  if (batteryFull() && !pays(list[0])) saveFor(list[0]);
  return false;
}
/** Starts every ready overloader whose towers are in a fight. */
export function rushMachines(): void {
  for (const w of WORKS) {
    if (mechOf(w).id !== 'P04' || !w.run || w.cool > 0) continue;
    const b = BLD[w.id];
    const busy = TOWERS.filter((t) => t.own >= 0 && t.since < P.heat && Math.hypot(t.x - b.x, t.z - b.z) <= OVERLOAD.r);
    if (busy.length >= P.rush) issue({ t: 'overload', id: w.id, f: HUMAN });
  }
}
