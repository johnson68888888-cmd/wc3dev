// The body on a temple's stage stands for its unit until the entrance is over or the fight calls. Presentation only:
// the unit itself is in the field from the moment it is released.
import { BLD, type Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { BRANCHES } from '../data/horde-industry.ts';
import { HOST, type HostState } from '../data/legion.ts';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import type { Carried, Stage } from './ritual.d.mts';

interface Exit {
  at: number;
  site: Building;
  serial: number;
  x: number;
  z: number;
  /** Set until the unit's own body takes over. */
  stage?: Stage;
  left?: { at: number; span: number; pose: Carried };
}
const stages = new WeakMap<Building, Stage>();
const temples = new WeakMap<Building, Exit>();
const children = new WeakMap<HostState, Exit>();
/** A unit pushed this far (m) from its spot has better things to do than finish its entrance. */
const STIRRED = 0.5;
const watched = (b: Building) => b.alive && inspectable(b) && inView(b.x, b.z, b.def.w + 4);

export function setStage(site: Building, stage: Stage | undefined): void {
  if (stage) stages.set(site, stage);
  else stages.delete(site);
}

/** The order is complete and the unit stands in the field: the stage plays its entrance. */
export function releaseBoss(x: number, unit: number, z: number, serial: number, id: number): void {
  const b = BLD[id];
  const cohort = G.cohorts[unit];
  if (!b?.host || !cohort || !HOST[b.host - 1]?.boss || !b.alive || temples.get(b)?.serial === serial) return;
  const exit: Exit = { at: G.time, site: b, serial, x, z };
  temples.set(b, exit);
  if (!watched(b)) return;
  exit.stage = stages.get(b);
  if (exit.stage) children.set(cohort, exit);
}

/** Where the performer of row `i` is, while it still performs. */
export function performing(state: HostState | undefined, i: number): { x: number; y: number; z: number } | undefined {
  const exit = state && children.get(state);
  if (!state || !exit?.stage) return undefined;
  const { stage } = exit;
  const age = G.time - exit.at;
  if (age < 0 || !watched(exit.site)) {
    children.delete(state);
    return undefined;
  }
  const calm = state.move < 0 && Math.hypot(Z.x[i] - exit.x, Z.z[i] - exit.z) < STIRRED;
  if (age < stage.seconds && calm && Z.state[i] !== ZSTATE.dying) return stage.where();
  const pose = stage.hand();
  const span = 0.3 + 0.08 * Math.hypot(Z.x[i] - pose.at.x, Z.z[i] - pose.at.z);
  exit.left = { at: G.time, span, pose };
  exit.stage = undefined;
  return undefined;
}

/** The pose a unit takes over from the stage and the share of it that is left. */
export function handOver(state: HostState | undefined): { from: Carried; carry: number } | undefined {
  const left = state && children.get(state)?.left;
  if (!left) return;
  const u = (G.time - left.at) / left.span;
  if (u < 0 || u >= 1) return;
  return { from: left.pose, carry: 1 - u * u * (3 - 2 * u) };
}
/** When the unit came to rest: its idle runs on from there, as the entrance ends on its first frame. */
export const stoodAt = (state: HostState | undefined): number | undefined => state && children.get(state)?.left?.at;

/** Seconds since order `serial` of `site` released its boss, or -1. */
export function releaseAge(site: Building, serial: number): number {
  const exit = temples.get(site);
  return exit?.serial === serial && G.time >= exit.at ? G.time - exit.at : -1;
}
export const relicIds: ReadonlySet<string> = new Set(BRANCHES.flatMap((b) => b.prop || []));
