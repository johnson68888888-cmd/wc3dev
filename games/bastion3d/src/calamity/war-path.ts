// How a calamity gets about on a map: straight on where the ground is open, else by a planned way, else down the
// horde's siege field; never into water, rock or a wall. It treads down the trees in its way.
import { trampleTrees } from '../boss/tree-crush.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { WAY } from '../data/calamity-war.ts';
import { canHit } from '../sim/faction.ts';
import { houseKey } from '../units/foes.ts';
import { astar, fDist, fNext, losFree, nearestFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBld, gBlock, gGate } from '../world/grid.ts';
import { ARENA } from './arena.ts';
import type { Calamity } from './calamity.ts';
import type { Duty } from './duty.ts';
import { LENS, ownX, ownZ, worldX, worldZ } from './lens.ts';
import type { Prey } from './prey.ts';

const { hypot, max, sin, cos } = Math;
/** Metres of shoulder room a straight way needs. */
const ROOM = 1.1;
const passes = (c: number): boolean => c >= 0 && (gBlock[c] === CELL.free || gBlock[c] === CELL.tree || gGate[c] === 2);
const goes = (m: Calamity, wx: number, wz: number, dt: number): true => {
  m.go(ownX(wx), ownZ(wz), dt);
  return true;
};
function plan(d: Duty, x: number, z: number, wx: number, wz: number, f: number): void {
  d.planned = ARENA.time;
  d.goal = { x: wx, z: wz };
  d.way = astar(x, z, wx, wz, undefined, f) ?? [];
  d.leg = 0;
}
/** Goes on along the planned way; false once it has come to its end. */
function along(m: Calamity, d: Duty, x: number, z: number, dt: number): boolean {
  while (d.leg < d.way.length) {
    const [px, pz] = d.way[d.leg];
    if (hypot(px - x, pz - z) > WAY.near) return goes(m, px, pz, dt);
    d.leg++;
  }
  return false;
}
/** One hop down the siege field, or false where a wall or nothing at all comes next. */
function flows(m: Calamity, x: number, z: number, dt: number): boolean {
  const c = cellIdx(x, z);
  const next = c >= 0 && Number.isFinite(fDist[c]) ? fNext[c] : -1;
  if (next < 0 || !passes(next)) return false;
  const after = fNext[next];
  const to = after >= 0 && passes(after) ? after : next;
  return goes(m, cellX(to), cellZ(to), dt);
}
/** One step towards the world point (wx, wz), whose body reaches `r` round it; false when there is no way on. */
export function tread(m: Calamity, d: Duty, wx: number, wz: number, dt: number, r = 0): boolean {
  const { f } = m.hand;
  const [x, z] = [worldX(m.x), worldZ(m.z)];
  const far = hypot(wx - x, wz - z);
  if (far < 0.4) return true;
  // up to the hide of a building, not into it
  const share = max(0, far - r - 0.6) / far;
  if (losFree(x, z, x + (wx - x) * share, z + (wz - z) * share, f, ROOM)) return goes(m, wx, wz, dt);
  const old = ARENA.time - d.planned > WAY.plan * (far > 60 ? 4 : 1);
  if (old || hypot(d.goal.x - wx, d.goal.z - wz) > 4) plan(d, x, z, wx, wz, f);
  if (along(m, d, x, z, dt)) return true;
  // the way ends where a wall begins
  return far > r + 14 && flows(m, x, z, dt);
}
/** The first building of somebody `f` may strike on the line from (x, z) to (wx, wz), else on the siege field. */
export function barrier(x: number, z: number, wx: number, wz: number, f: number): Building | undefined {
  const far = hypot(wx - x, wz - z);
  for (let k = 1; k < far; k += 0.5) {
    const b = standsAt(cellIdx(x + ((wx - x) * k) / far, z + ((wz - z) * k) / far), f);
    if (b) return b;
  }
  let c = cellIdx(x, z);
  for (let k = 0; k < 40 && c >= 0; k++) {
    const b = standsAt(c, f);
    if (b) return b;
    c = fNext[c];
  }
  return undefined;
}
/** No rock and nobody's walls between m and p; trees are nothing to it. */
export function clearTo(m: Calamity, p: Prey): boolean {
  const [x, z] = [worldX(m.x), worldZ(m.z)];
  const [dx, dz] = [worldX(p.x) - x, worldZ(p.z) - z];
  const far = hypot(dx, dz);
  for (let k = 0.7; k < far - p.r * LENS.k; k += 0.7) {
    const c = cellIdx(x + (dx * k) / far, z + (dz * k) / far);
    if (c < 0 || gBlock[c] === CELL.cliff) return false;
    if (gBlock[c] === CELL.building && gGate[c] !== 2 && houseKey(BLD[gBld[c]]) !== p.key) return false;
  }
  return true;
}
function standsAt(c: number, f: number): Building | undefined {
  if (c < 0 || gBlock[c] !== CELL.building || gGate[c] === 2) return undefined;
  const b = BLD[gBld[c]];
  return b?.alive && canHit(f, b.f) ? b : undefined;
}

/** Moves that carry it over whatever lies below. */
const ALOFT: ReadonlySet<string> = new Set([
  'Starfall',
  'Flash',
  'Seven',
  'Reap',
  'Swap',
  'Swarm',
  'Dive',
  'Under',
  'Breach',
  'Birth',
  'Banquet',
  'Pyre',
]);
/** Metres a second it slides off ground that bears nobody. */
const SLIDES = 9;
const put = (m: Calamity, wx: number, wz: number): void => {
  m.x = ownX(wx);
  m.z = ownZ(wz);
};
/** After its step: no foot in water, rock or a wall, its flanks off the cliffs, and the trees about it down. */
export function footing(m: Calamity, dt: number): void {
  if (m.buried || m.down || m.den || ALOFT.has(m.clip)) return;
  const [x, z] = [worldX(m.x), worldZ(m.z)];
  if (!passes(cellIdx(x, z))) {
    const [ox, oz] = [worldX(m.px), worldZ(m.pz)];
    if (passes(cellIdx(ox, oz))) {
      // along the edge, if one of the two ways is free
      if (passes(cellIdx(x, oz))) put(m, x, oz);
      else if (passes(cellIdx(ox, z))) put(m, ox, z);
      else put(m, ox, oz);
      return;
    }
    slideOut(m, x, z, dt);
    return;
  }
  const r = m.trunk.body * LENS.k;
  if (m.clip === 'Walk') trampleTrees(x, z, m.hand.f, r + 0.6);
  standOff(m, x, z, r, dt);
}
function slideOut(m: Calamity, x: number, z: number, dt: number): void {
  const at = cellIdx(x, z);
  const c = at < 0 ? -1 : nearestFree(at, (k) => Number.isFinite(fDist[k]));
  if (c < 0) return;
  const [dx, dz] = [cellX(c) - x, cellZ(c) - z];
  const far = hypot(dx, dz) || 1;
  const by = Math.min(far, SLIDES * dt);
  put(m, x + (dx / far) * by, z + (dz / far) * by);
}
/** Cliffs and water within its girth push it away, unless they do so from both sides. */
function standOff(m: Calamity, x: number, z: number, r: number, dt: number): void {
  let [ux, uz] = [0, 0];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const c = cellIdx(x + sin(a) * r, z + cos(a) * r);
    if (c >= 0 && gBlock[c] !== CELL.cliff && gBlock[c] !== CELL.water) continue;
    ux -= sin(a);
    uz -= cos(a);
  }
  const far = hypot(ux, uz);
  if (far < 0.3) return;
  const by = 1.6 * dt;
  const [nx, nz] = [x + (ux / far) * by, z + (uz / far) * by];
  if (passes(cellIdx(nx, nz))) put(m, nx, nz);
}
/** It wants to walk and does not get on: back to the nearest ground that leads to the city. */
export function unstick(m: Calamity, d: Duty, dt: number): void {
  const now = ARENA.time;
  const [x, z] = [worldX(m.x), worldZ(m.z)];
  const c = cellIdx(x, z);
  const lost = c < 0 || !Number.isFinite(fDist[c]);
  if (m.den) return;
  // a leap has put it into a wood or a pocket where nobody can come or go: out of there
  if (lost && m.clip === 'Idle' && !m.mark && passes(c)) {
    if (now - d.stood.at > WAY.shut) slideOut(m, x, z, dt);
    return;
  }
  if (m.clip !== 'Walk' || hypot(x - d.stood.x, z - d.stood.z) > 2) {
    d.stood = { x, z, at: now };
    return;
  }
  if (now - d.stood.at < (lost ? WAY.stuck : WAY.lost)) return;
  const free = c < 0 ? -1 : nearestLed(c);
  if (free >= 0) put(m, cellX(free), cellZ(free));
  [m.px, m.pz] = [m.x, m.z];
  d.way = [];
  d.planned = Number.NEGATIVE_INFINITY;
  d.stood = { x: worldX(m.x), z: worldZ(m.z), at: now };
}
/** The nearest cell from which the siege field leads on, however far it is; ties go to the lower cell. */
function nearestLed(from: number): number {
  let best = -1;
  let least = Number.POSITIVE_INFINITY;
  for (let c = 0; c < fDist.length; c++) {
    if (!Number.isFinite(fDist[c]) || gBlock[c] !== CELL.free || c === from) continue;
    const d = (cellX(c) - cellX(from)) ** 2 + (cellZ(c) - cellZ(from)) ** 2;
    if (d >= least || d < 4) continue;
    least = d;
    best = c;
  }
  return best;
}
