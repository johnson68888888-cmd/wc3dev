// The power grid of a match: one for the whole map, no wires. Every step it counts what the plants and the shrine give
// and lets as many machines run as that feeds, in the order of KEEP. What they do with it: plants.ts.
import { BLD, type Building } from '../buildings/buildings.ts';
import { holdsSite } from '../buildings/contracts.ts';
import type { MechDef } from '../data/def-shape.ts';
import { CUT_FOR, KEEP, SHRINE_POWER, WARD } from '../data/sky-grid.ts';
import { isTower } from '../data/sky-war.ts';
import type { BuildingId } from '../sim/ids.ts';
import { CAMP } from '../world/grid.ts';
import { TOWERS } from './roster.ts';
import { Tower } from './tower.ts';

/** One finished machine of the player's; plain numbers, saved as they are (state.ts). Times in seconds. */
export interface Works {
  readonly id: BuildingId;
  /** Switched off by the player. */
  off: boolean;
  /** It has its current. */
  run: boolean;
  /** Until a machine that was cut off may start again. */
  wait: number;
  /** Overloader: what is left of the rush, and until the next may begin. */
  rush: number;
  cool: number;
  /** Shield: what it can still take, how long nothing has struck it, until a broken one is back, how far it is up. */
  left: number;
  calm: number;
  gone: number;
  rose: number;
}
/** In the order in which a shortage spares them. */
export const WORKS: Works[] = [];

export const mechOf = (w: Works): MechDef => BLD[w.id].def.mech as MechDef;
/** Shields first, then by KEEP; what gives current stands last. */
function place(id: MechDef['id']): number {
  const k = (KEEP as readonly string[]).indexOf(isTower(id) ? 'tower' : id);
  return k < 0 ? KEEP.length : k;
}
export const worksOf = (b: Building): Works | undefined => WORKS.find((w) => w.id === b.id);

/** What the grid gives and what everything switched on asks for. */
export function gridNow(): { made: number; asked: number; cut: number } {
  let made = holdsSite('sky-shrine') ? SHRINE_POWER : 0;
  let asked = 0;
  let cut = 0;
  for (const w of WORKS) {
    const { power } = mechOf(w);
    if (power > 0) made += power;
    else if (!w.off) {
      asked -= power;
      if (!w.run) cut++;
    }
  }
  return { made, asked, cut };
}
const stands = (b: Building): boolean => !!b.def.mech && b.alive && b.done;
/** New machines join, the fallen leave. */
function muster(): void {
  let n = 0;
  for (let i = 0; i < BLD.length; i++) if (stands(BLD[i])) n++;
  if (n === WORKS.length && WORKS.every((w) => BLD[w.id].alive)) return;
  keepIf(WORKS, (w) => BLD[w.id].alive);
  keepIf(TOWERS, (t) => t.own < 0 || BLD[t.own].alive);
  for (const b of BLD) if (stands(b) && !worksOf(b)) join(b, b.def.mech as MechDef);
  WORKS.sort((a, b) => place(mechOf(a).id) - place(mechOf(b).id) || a.id - b.id);
}
function keepIf<T>(list: T[], ok: (v: T) => boolean): void {
  for (let k = list.length - 1; k >= 0; k--) if (!ok(list[k])) list.splice(k, 1);
}
function join(b: Building, { id, power }: MechDef): void {
  const fresh = { off: false, run: power > 0, wait: 0, rush: 0, cool: 0, left: WARD.bears, calm: 0, gone: 0, rose: 0 };
  WORKS.push({ id: b.id, ...fresh });
  if (!isTower(id)) return;
  // it wakes looking outward
  const w = new Tower(id, b.x, b.z, Math.atan2(b.x - CAMP.x, b.z - CAMP.z), b.f);
  w.own = b.id;
  w.supply = 'off';
  TOWERS.push(w);
}
/** The first in line get their current until the grid has no more to give. */
function share(dt: number): void {
  const { made } = gridNow();
  let used = 0;
  let short = false;
  for (const w of WORKS) {
    const { power } = mechOf(w);
    if (power > 0) continue;
    if (w.wait > 0) w.wait -= dt;
    if (w.off) {
      w.run = false;
      continue;
    }
    used -= power;
    short ||= used > made;
    if (short && w.run) w.wait = CUT_FOR;
    w.run = !short && w.wait <= 0;
  }
}
export const running = (id: MechDef['id']): Works[] => WORKS.filter((w) => w.run && mechOf(w).id === id);
/** Counts the current and hands it out. */
export function gridStep(dt: number): void {
  muster();
  if (WORKS.length) share(dt);
}
