// Landmarks for the city. A lone soldier walks by day to the nearest one whose guards are gone; a detachment that
// outguns the guards of a great hall marches on it, fights them and stands there until it is ours. It need not be back
// for the next wave: the days are too short for that walk, and enough of the army stays home. Clearing, ownership and
// who keeps a hall are public.
import { PHASE } from '../data/army.ts';
import { isHallSite } from '../data/hall-posts.ts';
import { CLAIM as C } from '../data/recon.ts';
import { LAYER, siteReach } from '../scenario/layer-gen.ts';
import { unguarded } from '../scenario/sites.ts';
import { HUMAN, isEnemy } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { soldierPower } from '../units/power.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { astar, nearestFree, type Path } from '../world/flow.ts';
import { CAMP, cellIdx, cellX, cellZ } from '../world/grid.ts';
import { zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zId, zRowOf } from '../zombies/zombies.ts';
import type { ArmyState } from './army-state.ts';
import { campPower } from './camp-power.ts';
import { issue } from './issue.ts';
import { go } from './march.ts';
import { abroad } from './recon.ts';

const free = (a: ArmyState, s: Soldier): boolean =>
  s.alive &&
  !s.dying &&
  s.ai &&
  s.f === HUMAN &&
  !s.def.hero &&
  !s.def.summon &&
  s.enter < 0 &&
  s.hp >= s.def.hp * C.health &&
  !a.patrol.ids.includes(s.id) &&
  !a.patrol.returning.includes(s.id) &&
  !a.patrol.hunt.ids.includes(s.id) &&
  !abroad(a, s.id);
/** The way to a landmark out of reach, m. */
const UNKNOWN = 9999;
const kindOf = (k: number): string => LAYER.doc?.sites[k]?.kind ?? 'seat';
/** Somebody not of the landmark's own keeps a camp beside it: a lone soldier would die there. */
const beset = ({ x, z }: { x: number; z: number }): boolean =>
  G.camps.some((c) => !c.hall && c.left > 0 && Math.hypot(c.x - x, c.z - z) < C.guards);
const wanted = (k: number): boolean => kindOf(k) !== 'seat' && !G.scn.own[k] && !beset(LAYER.sites[k]);
/** Who still keeps hall `k`, in power; 0 when nobody does. */
function guardsOf(k: number): number {
  if (unguarded(k)) return 0;
  const hall = LAYER.doc?.sites[k].appearance;
  const camp = isHallSite(hall) ? G.camps.find((c) => c.hall === hall) : undefined;
  return camp ? campPower(camp) : Number.POSITIVE_INFINITY;
}
const power = (crew: readonly Soldier[]): number => crew.reduce((sum, s) => sum + soldierPower(s), 0);
/** Seconds until who is out by day has to be back. */
const left = (): number => G.nextWave - G.time - C.margin;

/** Measures the way from home to one more landmark a think, afresh every wave, along the paths soldiers take. */
function survey(a: ArmyState): void {
  const c = a.claim;
  if (c.wave !== G.wave) Object.assign(c, { wave: G.wave, ways: [] });
  const p = LAYER.sites[c.ways.length];
  if (!p) return;
  const from = nearestFree(cellIdx(CAMP.x, CAMP.z));
  const to = nearestFree(cellIdx(p.x, p.z));
  const near = Math.hypot(p.x - CAMP.x, p.z - CAMP.z) <= C.range && wanted(c.ways.length) && from >= 0 && to >= 0;
  c.ways.push(near ? lengthOf(astar(cellX(from), cellZ(from), cellX(to), cellZ(to))) : UNKNOWN);
}
function lengthOf(path: Path | null): number {
  if (!path) return UNKNOWN;
  let sum = 0;
  for (let k = 1; k < path.length; k++) sum += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]);
  return sum;
}
/** The fastest who is back in time. */
function lone(crew: readonly Soldier[], way: number): Soldier[] {
  if (crew.length <= C.home) return [];
  const [s] = [...crew].sort((u, v) => v.def.spd - u.def.spd || u.id - v.id);
  return (2 * way) / s.def.spd < left() ? [s] : [];
}
/**
 * As many of the strongest as beat `guards`, when they get there by day and the city keeps its share.
 */
function force(crew: readonly Soldier[], guards: number, way: number): Soldier[] {
  const need = guards * C.edge;
  if (power(crew) * (1 - C.keep) < need) return [];
  const list = [...crew].sort((u, v) => soldierPower(v) - soldierPower(u) || u.id - v.id);
  if (list.some((s) => way / s.def.spd > left())) return [];
  let n = 1;
  while (n < list.length && power(list.slice(0, n)) < need) n++;
  return list.slice(0, n);
}
function choose(a: ArmyState): void {
  const c = a.claim;
  const crew = SOL.filter((s) => free(a, s));
  const order = c.ways.map((way, k) => ({ k, way })).filter(({ k, way }) => way < UNKNOWN && wanted(k));
  for (const { k, way } of order.sort((u, v) => u.way - v.way || u.k - v.k)) {
    const guards = guardsOf(k);
    const team = guards ? force(crew, guards, way) : lone(crew, way);
    if (!team.length) continue;
    Object.assign(c, { site: k, ids: team.map((s) => s.id), raid: guards > 0, met: false, until: G.time + C.patience });
    return;
  }
}
/** The camp a raid is out for, as its row in G.camps, or -1. */
export function raided(a: ArmyState): number {
  const hall = a.claim.raid ? LAYER.doc?.sites[a.claim.site]?.appearance : undefined;
  return hall ? G.camps.findIndex((c) => c.hall === hall && c.left > 0) : -1;
}
export const raidPower = (a: ArmyState): number => power(crewOf(a));
const crewOf = (a: ArmyState): Soldier[] =>
  a.claim.ids.flatMap((id) => SOL.find((s) => s.id === id && s.alive && s.ai && s.hp >= s.def.hp * C.flee) ?? []);

/**
 * Keeps the guard the raid shoots at, else picks the one nearest its first man: an advancing line passes sleepers by.
 */
function mark(a: ArmyState, [lead]: readonly Soldier[]): number {
  const p = LAYER.sites[a.claim.site];
  let best = C.guards as number;
  let id = 0;
  for (let i = 0; i < Z.n; i++) {
    if (!isEnemy(HUMAN, Z.f[i]) || Z.state[i] === ZSTATE.dying || !zInSight(i)) continue;
    if (Math.hypot(Z.x[i] - p.x, Z.z[i] - p.z) > C.guards) continue;
    if (Z.id[i] === a.claim.foe) return Z.id[i];
    const d = Math.hypot(Z.x[i] - lead.x, Z.z[i] - lead.z);
    if (d < best || !id) [best, id] = [d, Z.id[i]];
  }
  return id;
}
/** Whether the crew still out goes on. */
function goesOn(a: ArmyState, crew: readonly Soldier[]): boolean {
  const { site, raid, until } = a.claim;
  if (site < 0 || !crew.length || !wanted(site) || a.breach >= 0 || G.finalSpawned) return false;
  if (!raid) return a.phase === PHASE.grow && !G.night && left() > 0;
  return G.time < until && power(crew) >= guardsOf(site) * C.fold;
}
/** Sends a crew out, or calls it back when its landmark is ours or its chance is gone. */
export function planClaim(a: ArmyState): void {
  const c = a.claim;
  survey(a);
  const crew = crewOf(a);
  c.ids = crew.map((s) => s.id);
  if (goesOn(a, crew)) {
    c.met ||= !c.raid || gathered(c.site, crew);
    c.foe = c.raid && c.met ? mark(a, crew) : 0;
    return;
  }
  Object.assign(c, { site: -1, ids: [], raid: false, met: false, foe: 0 });
  if (G.wave >= C.wave && a.phase === PHASE.grow && !G.night && a.breach < 0 && !G.finalSpawned) choose(a);
}
/** Where a raid gathers: short of the hall, on the city's side. */
function muster(k: number): { x: number; z: number } {
  const p = LAYER.sites[k];
  const d = Math.hypot(p.x - CAMP.x, p.z - CAMP.z);
  const share = Math.max(0, d - C.muster) / d;
  return { x: CAMP.x + (p.x - CAMP.x) * share, z: CAMP.z + (p.z - CAMP.z) * share };
}
function gathered(k: number, crew: readonly Soldier[]): boolean {
  const at = muster(k);
  const there = crew.filter((s) => Math.hypot(s.x - at.x, s.z - at.z) <= C.circle).length;
  return there >= crew.length * C.most;
}
/** A crew member's order: to the meeting place, to the landmark, and stand there. */
export function claimSite(a: ArmyState, s: Soldier): boolean {
  const { site, ids, met, foe } = a.claim;
  const d = LAYER.doc?.sites[site];
  if (!d || !ids.includes(s.id)) return false;
  const i = foe ? zRowOf(foe, -1) : -1;
  if (i >= 0) return s.order.target === foe || !issue({ t: 'attack', ids: [s.id], zid: zId(i) });
  const p = met ? LAYER.sites[site] : muster(site);
  if (met && s.tid === -1 && Math.hypot(s.x - p.x, s.z - p.z) < siteReach(d) - 1) return go(s, s.x, s.z, false, true);
  return go(s, p.x, p.z, true);
}
