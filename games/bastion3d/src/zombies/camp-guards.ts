// Camp formations at placement and on even dawns. Check the entire group before spawning anyone.
import { TAU } from '@wc3dev/core';
import { CAMPS, type CampTier } from '../data/camps.ts';
import { ZRANK } from '../data/zombies.ts';
import { enthrone } from '../legion/wave.ts';
import { CAMP_F, HUMAN, holds } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { fDist, nearestFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, terrData } from '../world/grid.ts';
import { fogOn, inSight, visionUpdate } from '../world/vision.ts';
import { zEmpower } from './zombie-power.ts';
import { MAXZ, Z, type ZType, zSpawn } from './zombies.ts';

const size = 1 + Math.max(...CAMPS.tiers.map((t) => t.guards.length));
const xs = new Float64Array(size);
const zs = new Float64Array(size);
const taken = new Int32Array(size);
const available = (cell: number): boolean => Number.isFinite(fDist[cell]) && !taken.includes(cell);

function spot(j: number, px: number, pz: number, refill: boolean): boolean {
  let x = px;
  let z = pz;
  let cell = cellIdx(x, z);
  if (cell < 0) return false;
  if (gBlock[cell] !== CELL.free || !Number.isFinite(fDist[cell])) {
    cell = nearestFree(cell, available);
    if (cell < 0) return false;
    x = cellX(cell);
    z = cellZ(cell);
  }
  if (refill && (holds(terrData, cell, HUMAN) || inSight(x, z))) return false;
  taken[j] = cell;
  xs[j] = x;
  zs[j] = z;
  return true;
}

/** Puts one body of camp k at place j: the leader at place 0, his guards after him. */
function post(k: number, type: ZType, j: number, T: CampTier): void {
  const lead = j === 0;
  const i = zSpawn(type, xs[j], zs[j], false);
  Z.camp[i] = k + 1;
  Z.f[i] = CAMP_F;
  if (lead) Z.rank[i] = ZRANK.leader;
  zEmpower(i, lead ? T.leaderHp * T.hpMul : T.hpMul, lead ? T.leaderSc : 1, lead);
  if (lead) enthrone(i, 'C02');
}

/** Returns the leader row or -1 if the formation cannot be placed. */
export function fillCamp(k: number, tier: number, r: () => number, refill: boolean): number {
  const c = G.camps[k];
  const T = CAMPS.tiers[tier];
  if (Z.n + T.guards.length + 1 > MAXZ) return -1;
  taken.fill(-1);
  if (!spot(0, c.x, c.z, refill)) return -1;
  for (let j = 1; j <= T.guards.length; j++) {
    const a = r() * TAU;
    const rr = (0.5 + 0.5 * r()) * CAMPS.radius;
    if (!spot(j, c.x + Math.cos(a) * rr, c.z + Math.sin(a) * rr, refill)) return -1;
  }
  const leader = Z.n;
  for (let j = 0; j <= T.guards.length; j++) {
    post(k, j ? T.guards[j - 1] : T.leader, j, T);
  }
  c.tier = tier;
  c.left = T.guards.length + 1;
  if (refill) c.refilledAt = G.time;
  return leader;
}

/** Fixed camps can gate treasure and scripted objectives. Only random camps return. */
export function campDawn(): void {
  if (G.wave % CAMPS.refill.nights || !fogOn() || G.finalSpawned) return;
  let refreshed = false;
  for (let k = 0; k < G.camps.length; k++) {
    const c = G.camps[k];
    const home = cellIdx(c.x, c.z);
    if (c.left || G.scn.camp.includes(k) || gBlock[home] !== CELL.free || !Number.isFinite(fDist[home])) continue;
    // Daylight restores sight before the normal staggered refresh.
    if (!refreshed) {
      visionUpdate();
      refreshed = true;
    }
    fillCamp(k, Math.min(c.tier + 1, CAMPS.tiers.length - 1), SR.map, true);
  }
}
