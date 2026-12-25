// How far a soldier hits and how far it looks for a target. The range travels in a typed array: V8 boxes the doubles
// of a call it does not inline.
import { ORDER_RULES } from '@wc3dev/rts/sim';
import { CALDERA, FURNACE } from '../data/caldera.ts';
import { STAG } from '../data/lords.ts';
import { THORN_TIDE } from '../data/thornwood-skills.ts';
import { SOLDIER } from '../data/units.ts';
import { G } from '../sim/game-state.ts';
import { meleeContact } from './melee.ts';
import { zInReach } from './shot-los.ts';
import { soldierRange } from './stat-mods.ts';
import { uOnPost } from './unit-orders.ts';
import type { Soldier } from './units.ts';

/** Metres `within` measures against. */
const REACH = new Float64Array(1);
/** Zombie row i is in range of s: ranged soldiers' reach follows the height difference, melee's doesn't. */
const within = (s: Soldier, i: number): boolean =>
  s.def.melee ? meleeContact(s, i, REACH[0]) : zInReach(s.x, s.z, REACH[0], i);

/** Soldier s can hit zombie row i from where it stands. */
export function inRange(s: Soldier, i: number): boolean {
  REACH[0] = soldierRange(s);
  return within(s, i);
}
/** Zombie row i is near enough for s to keep it as its target. */
export function inAcquire(s: Soldier, i: number): boolean {
  REACH[0] = acquireR(s);
  return within(s, i);
}

/** Distance within which `s` picks a target: its range, or for a melee unit that can walk or guards its post on
 *  stop, the wider acquire radius. */
export function acquireR(s: Soldier): number {
  const r = soldierRange(s);
  const k = s.order.kind;
  const roam = ORDER_RULES[k].walk || (k === 'stop' && uOnPost(s));
  if (s.def.key === STAG && G.stag && !G.stag.rest && G.stag.wait.includes(0)) return THORN_TIDE.far;
  if (s.def.key === CALDERA && !G.furnace?.wait) return FURNACE.reach;
  return s.def.melee && roam ? Math.max(r, SOLDIER.meleeAcquire) : r;
}
