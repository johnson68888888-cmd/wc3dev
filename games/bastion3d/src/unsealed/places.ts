// Where the five nests break out of the ground: level, dry and empty, on the horde's side of the map, far apart, with a
// free ring round the walls so that no way is cut, and open ground before the mouth that leads to the city. The spots
// are drawn from the map's and the match's seeds alone, so nothing else in the match is dealt a different hand.
import { hypot, rng } from '@wc3dev/core';
import { BLD } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { type CalamityKind, CRADLES } from '../data/calamity-nests.ts';
import { SEAL } from '../data/calamity-war.ts';
import { gSite, LAYER } from '../scenario/layer-gen.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { atLarge, gDomain } from '../world/domain-ground.ts';
import { fDist } from '../world/flow.ts';
import { frontReserved, waveMouth } from '../world/front-grid.ts';
import { CAMP, CELL, cellIdx, gBlock, HALF, MAP, N } from '../world/grid.ts';
import { gCorner } from '../world/heights.ts';

export interface Place {
  x: number;
  z: number;
  yaw: number;
}
/** Cells from the edge of the map nothing is built on. */
const EDGE = 4;
const open = (c: number): boolean => gBlock[c] === CELL.free || gBlock[c] === CELL.tree;
const level = (x: number, z: number, h: number): boolean => gCorner[z * (N + 1) + x] === h;
function sound(x: number, z: number): boolean {
  const c = z * N + x;
  if (!open(c) || gSite[c] || gDomain[c] || frontReserved(c) || waveMouth(c)) return false;
  const h = gCorner[z * (N + 1) + x];
  return level(x + 1, z, h) && level(x, z + 1, h) && level(x + 1, z + 1, h);
}
/** Sums of what is not sound over the rectangle from the map's corner to each cell, so that any rectangle takes four
 *  reads. */
function ledger(): (x: number, z: number, w: number, d: number) => number {
  const M = N + 1;
  const sum = new Int32Array(M * M);
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const inside = x >= EDGE && z >= EDGE && x < N - EDGE && z < N - EDGE;
      const bad = inside && sound(x, z) ? 0 : 1;
      sum[(z + 1) * M + x + 1] = bad + sum[z * M + x + 1] + sum[(z + 1) * M + x] - sum[z * M + x];
    }
  return (x, z, w, d) => sum[(z + d) * M + x + w] - sum[z * M + x + w] - sum[(z + d) * M + x] + sum[z * M + x];
}
const YAWS = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;
/** The quarter turn that looks most towards the command centre from (x, z). */
function mouthOf(x: number, z: number): number {
  const [dx, dz] = [CAMP.x - x, CAMP.z - z];
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? YAWS[1] : YAWS[3];
  return dz > 0 ? YAWS[0] : YAWS[2];
}
/** So long is the longest way over open ground; what costs more leads through somebody's walls. */
const LED = 1500;
/** Open ground before the mouth, all the way, and it leads to the city. */
function leads(kind: CalamityKind, { x, z, yaw }: Place, most: number): boolean {
  const [dx, dz] = [Math.round(Math.sin(yaw)), Math.round(Math.cos(yaw))];
  const from = BDEF[CRADLES[kind].key].depth / 2;
  let reached = false;
  for (let k = 1; k <= CRADLES[kind].apron; k++)
    for (let side = -3; side <= 3; side++) {
      const c = cellIdx(x + dx * (from + k) + dz * side, z + dz * (from + k) + dx * side);
      if (c < 0 || !open(c)) return false;
      reached ||= fDist[c] < most;
    }
  return reached;
}
/** Whose side of the map is it: the hive's, standing or fallen, else whatever is far from the city. */
function homeward(): (x: number, z: number) => number {
  const hive = BLD.find((b) => b.def.lair);
  if (!hive) return (x, z) => -hypot(x - CAMP.x, z - CAMP.z);
  return (x, z) => hypot(x - hive.x, z - hive.z) - 0.35 * hypot(x - CAMP.x, z - CAMP.z);
}
/** Each round asks for less: the distances shrink, never the ground itself. */
const ROUNDS = [1, 0.75, 0.5, 0.25] as const;
function clearOf(x: number, z: number, w: number, d: number, taken: readonly Place[], share: number): boolean {
  if (hypot(x - CAMP.x, z - CAMP.z) < SEAL.city * Math.max(share, 0.6)) return false;
  if (taken.some((p) => hypot(p.x - x, p.z - z) < Math.max(SEAL.apart * share, 27))) return false;
  const near = (r: number) => (o: { x: number; z: number }) =>
    Math.max(Math.abs(o.x - x) - w / 2, Math.abs(o.z - z) - d / 2) < r;
  if (G.camps.some((c) => c.left && atLarge(c) && near(SEAL.camp * share)(c))) return false;
  if (LAYER.sites.filter(atLarge).some(near(SEAL.camp * share))) return false;
  const walls = near(SEAL.walls * share);
  return !BLD.some((b) => b.alive && isAlly(HUMAN, b.f) && walls(b));
}
interface Spot {
  x: number;
  z: number;
  w: number;
  d: number;
}
/** Every sound rectangle for a nest of w by d cells, with a ring round it, whose mouth would look the way it is
 *  turned. */
function soundSpots(kind: CalamityKind): Spot[] {
  const def = BDEF[CRADLES[kind].key];
  const bad = ledger();
  return [false, true].flatMap((turn) => {
    const [w, d] = turn ? [def.depth, def.w] : [def.w, def.depth];
    const out: Spot[] = [];
    for (let z = 1; z + d + 1 < N; z++)
      for (let x = 1; x + w + 1 < N; x++) {
        const [cx, cz] = [x + w / 2 - HALF, z + d / 2 - HALF];
        const across = Math.abs(CAMP.x - cx) > Math.abs(CAMP.z - cz);
        if (across === turn && !bad(x - 1, z - 1, w + 2, d + 2)) out.push({ x: cx, z: cz, w, d });
      }
    return out;
  });
}
/** A place for the nest of `kind`, away from those `taken`. */
export function findPlace(kind: CalamityKind, taken: readonly Place[]): Place | undefined {
  const draw = rng(MAP.seed * 131 + G.seed * 17 + kind.charCodeAt(0) * 7 + kind.charCodeAt(1));
  const cost = homeward();
  const spots = soundSpots(kind);
  const tries = Math.min(spots.length, 40 * SEAL.spots);
  for (const share of ROUNDS) {
    const good: Place[] = [];
    const led = share < 0.5 ? Number.POSITIVE_INFINITY : LED;
    for (let k = 0; k < tries && good.length < SEAL.spots; k++) {
      const { x, z, w, d } = spots[Math.floor(draw() * spots.length)];
      const place = { x, z, yaw: mouthOf(x, z) };
      if (clearOf(x, z, w, d, taken, share) && leads(kind, place, led)) good.push(place);
    }
    if (good.length) return good.reduce((a, b) => (cost(b.x, b.z) < cost(a.x, a.z) ? b : a));
  }
  return undefined;
}
