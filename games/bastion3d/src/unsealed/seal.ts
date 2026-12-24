// The seal of the five calamities and the ground they come from: it breaks once in a match, their nests break out of
// the ground at once and for nothing, and a nest that is torn down or left sinks back.
import { HORDE_F } from '../ai/horde-state.ts';
import { BLD, type Building, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { matchLens } from '../calamity/bring.ts';
import { miscarry } from '../calamity/muster.ts';
import { LAIRS, type Nest, newNest } from '../calamity/nest.ts';
import { CALAMITY_TABLE, CRADLES, KINDS } from '../data/calamity-nests.ts';
import { SEAL } from '../data/calamity-war.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ, fellTree, gBld } from '../world/grid.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { findPlace } from './places.ts';
import { type Cradle, freshCradle } from './state.ts';

/** The seal is broken: the five may be bred. */
export const calamitiesFree = (): boolean => G.unsealed.freed > 0;
/** Time has been turned back and the match goes to its last chapter: what falls now stays down. */
export const lastChapter = (): boolean => G.unsealed.rewound > 0 && !G.rules.endless;

export function siteOf(c: Cradle): Building | undefined {
  const b = c.site >= 0 ? BLD[c.site] : undefined;
  return b?.alive && b.def.cradle ? b : undefined;
}
export const nestOf = (c: Cradle): Nest | undefined =>
  c.site < 0 ? undefined : LAIRS.find((n) => n.site === c.site && n.sinks === undefined);
/** The calamity of c has left its nest and lives. */
export const isOut = (c: Cradle): boolean => c.who > 0 && !c.due;

const inside = (b: Building, x: number, z: number): boolean => {
  const c = cellIdx(x, z);
  return c >= 0 && gBld[c] === b.id;
};
/** Whoever stood where the walls came up stands beside them. */
function makeRoom(b: Building): void {
  const out = (x: number, z: number): [number, number] => {
    const c = nearestFree(cellIdx(x, z));
    return c < 0 ? [x, z] : [cellX(c), cellZ(c)];
  };
  for (const s of SOL) if (s.alive && inside(b, s.x, s.z)) [s.x, s.z] = out(s.x, s.z);
  for (let i = 0; i < Z.n; i++)
    if (Z.state[i] !== ZSTATE.dying && inside(b, Z.x[i], Z.z[i])) [Z.x[i], Z.z[i]] = out(Z.x[i], Z.z[i]);
}
/** The nest of c breaks out of the ground where it is to stand. */
function raise(c: Cradle): void {
  const { key, k, front, apron } = CRADLES[c.kind];
  const across = Math.abs(Math.sin(c.yaw)) > 0.5;
  const b = placeBuilding(key, c.x, c.z, true, HORDE_F, across);
  makeRoom(b);
  c.site = b.id;
  const [s, u] = [Math.sin(c.yaw), Math.cos(c.yaw)];
  const back = (across ? b.def.w : (b.def.depth ?? b.def.w)) / 2 - front * k;
  const [x, z] = [b.x + s * back, b.z + u * back];
  const lens = matchLens(k);
  LAIRS.push({
    ...newNest(c.kind, x / k, z / k, c.yaw),
    lens,
    state: 'off',
    at: G.time - 60,
    reach: front + apron / k,
    half: 3 / k,
    site: b.id,
    rose: G.time,
  });
  EV.emit(E.cradleRose, b.x, 0, b.z, KINDS.indexOf(c.kind), b.id);
}
/** What stands where the walls are to come up gives way. */
function clear(c: Cradle): void {
  const { key } = CRADLES[c.kind];
  const w = placeSize(key, c.yaw);
  for (let z = -w[1] / 2 - 1; z <= w[1] / 2 + 1; z++)
    for (let x = -w[0] / 2 - 1; x <= w[0] / 2 + 1; x++) {
      const at = cellIdx(c.x + x, c.z + z);
      if (at >= 0) fellTree(at, Math.atan2(z, x), false, false);
    }
}
function placeSize(key: (typeof CRADLES)[Cradle['kind']]['key'], yaw: number): [number, number] {
  const { w, depth } = CALAMITY_TABLE[key];
  return Math.abs(Math.sin(yaw)) > 0.5 ? [depth, w] : [w, depth];
}
/** Raises the nest of c, at its old place while that is empty, else at another; false when there is none. */
export function raiseAgain(c: Cradle): boolean {
  const taken = G.unsealed.cradles.filter((o) => o !== c && siteOf(o));
  const place = findPlace(c.kind, taken);
  if (!place) return false;
  Object.assign(c, place);
  clear(c);
  raise(c);
  return true;
}
/** Breaks the seal, once in a match: five nests stand up at a stroke. */
export function breakSeal(by: 'emperor' | 'father'): void {
  const u = G.unsealed;
  if (u.freed) return;
  u.freed = Math.max(G.time, 1e-3);
  u.by = by;
  for (const kind of KINDS) {
    const c = freshCradle(kind, 0, 0, 0);
    u.cradles.push(c);
    raiseAgain(c);
  }
  EV.emit(E.sealBroken, 0, 0, 0, by === 'emperor' ? 1 : 2);
}
/** The nest of c is no more: what stirred in it is lost, what was paid for it too. */
export function lose(c: Cradle, gold: number): void {
  const nest = nestOf(c);
  if (nest) {
    if (c.who && c.due) {
      miscarry(c.who);
      c.who = 0;
    }
    nest.sinks = G.time;
    EV.emit(E.cradleSank, c.x, 0, c.z, KINDS.indexOf(c.kind), gold);
  }
  c.site = -1;
  c.start = c.due = 0;
}
/** Its work done, the nest of c sinks back by itself. */
export function sink(c: Cradle): void {
  const b = siteOf(c);
  lose(c, -1);
  if (b) bDestroy(b, true);
}
/** Nests that have sunk are forgotten. */
export function forgetSunk(): void {
  for (let i = LAIRS.length - 1; i >= 0; i--) {
    const { sinks } = LAIRS[i];
    if (sinks !== undefined && G.time - sinks > SEAL.sinks) LAIRS.splice(i, 1);
  }
}
/** World point `ahead` metres before the walls of c. */
export function before(c: Cradle, ahead: number): { x: number; z: number } {
  const { depth } = CALAMITY_TABLE[CRADLES[c.kind].key];
  const d = depth / 2 + ahead;
  return { x: c.x + Math.sin(c.yaw) * d, z: c.z + Math.cos(c.yaw) * d };
}
/** The horde is not beaten while one of the five lives or may still come. */
export const calamitiesLoom = (): boolean =>
  G.unsealed.kneels > 0 || G.unsealed.cradles.some((c) => c.who > 0 || !!siteOf(c));
