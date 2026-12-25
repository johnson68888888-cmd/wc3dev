// Remove spent bodies at pileBegin, never move packed rows while the zombie loop is iterating.
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { WITCH as W } from '../data/siege.ts';
import { ZOMBIE, ZRANK, ZTYPE } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { cellIdx, gFire } from '../world/grid.ts';
import { Z, ZSTATE, zSpawn } from './zombies.ts';

const ROW = SPECIAL_STATS.witch;
export function makeWitch(i: number): void {
  Z.rank[i] = ZRANK.witch;
  Z.mhp[i] = Z.hp[i] = ROW.hp;
  Z.cast[i] = ROW.rate;
}
function edible(i: number, c: number): boolean {
  if (Z.state[c] !== ZSTATE.dying || Z.type[c] === ZTYPE.boss || Z.burn[c] > 0 || Z.mt[c] > ZOMBIE.corpseT)
    return false;
  const x = Z.x[c];
  const z = Z.z[c];
  return (x - Z.x[i]) ** 2 + (z - Z.z[i]) ** 2 <= ROW.range ** 2 && !gFire[cellIdx(x, z)];
}
export function raiseDead(i: number): number {
  const s = G.siege;
  if (s.raisedWave !== G.wave) {
    s.raisedWave = G.wave;
    s.raised = 0;
  }
  let n = 0;
  for (let c = Z.n - 1; c >= 0 && n < W.count && s.raised < W.limit; c--) {
    if (!edible(i, c)) continue;
    const j = zSpawn(ZTYPE.walker, Z.x[c], Z.z[c], true, G.wave);
    if (j < 0) break;
    Z.f[j] = Z.f[i];
    Z.hp[j] = Z.mhp[j] / 2;
    Z.mt[c] = ZOMBIE.corpseT + 1;
    EV.emit(E.deadRise, Z.x[c], 0, Z.z[c]);
    s.raised++;
    n++;
  }
  return n;
}
export function casting(i: number, dt: number): boolean {
  Z.cast[i] -= dt;
  if (Z.cast[i] <= 0) {
    Z.cast[i] += ROW.rate;
    if (raiseDead(i)) {
      Z.mode[i] = ANIM.attack;
      Z.mt[i] = 0;
    }
  }
  if (Z.mode[i] !== ANIM.attack || Z.mt[i] >= 1) return false;
  Z.vx[i] = Z.vz[i] = 0;
  Z.mt[i] += dt;
  return true;
}

/** Hard has no nest economy. Promote one queued walker without changing squad counts or RNG draws. */
export function hardEscort(k: number, begin: number): void {
  if (G.diff !== 1.5 || k < W.from) return;
  for (let i = begin; i < G.spawnQ.length; i++) {
    const q = G.spawnQ[i];
    if (q.type !== ZTYPE.walker || q.elite || q.at !== undefined) continue;
    q.elite = ZRANK.witch;
    return;
  }
}
