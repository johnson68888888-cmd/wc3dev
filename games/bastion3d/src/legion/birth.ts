// A completed timer can still be blocked. Only a confirmed exit starts the two halves of the same shot.
import { BLD, type Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { BRANCHES } from '../data/horde-industry.ts';
import { HOST, type HostState } from '../data/legion.ts';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';

interface Exit {
  at: number;
  site: Building;
  serial: number;
  yaw: number;
}
const temples = new WeakMap<Building, Exit>();
const children = new WeakMap<HostState, Exit>();
export const OPEN_TIME = 1.42;
const RESTORE_TIME = 2.65;

export function releaseBoss(x: number, unit: number, z: number, serial: number, id: number): void {
  const b = BLD[id];
  const cohort = G.cohorts[unit];
  if (!b?.host || !cohort || !HOST[b.host - 1]?.boss || !b.alive || !inspectable(b) || !inView(b.x, b.z, 12)) return;
  if (temples.get(b)?.serial === serial) return;
  const yaw = Math.round(Math.atan2(z - b.z, x - b.x) / (Math.PI / 2)) * (Math.PI / 2);
  const exit = { at: G.time, site: b, serial, yaw };
  temples.set(b, exit);
  children.set(cohort, exit);
}

export function emergence(state: HostState): Exit | undefined {
  const exit = children.get(state);
  if (!exit) return;
  if (
    G.time < exit.at ||
    G.time >= exit.at + OPEN_TIME ||
    state.move >= 0 ||
    !exit.site.alive ||
    !inspectable(exit.site)
  ) {
    children.delete(state);
    return;
  }
  return exit;
}

export function releaseAge(site: Building, serial?: number): number {
  const exit = temples.get(site);
  if (!exit || (serial !== undefined && serial !== exit.serial)) return -1;
  const age = G.time - exit.at;
  return age >= 0 && age < RESTORE_TIME ? age : -1;
}
export const relicIds: ReadonlySet<string> = new Set(BRANCHES.map((b) => b.prop));
