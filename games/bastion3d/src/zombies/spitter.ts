// Acid walkers use packed projectiles with persistent target identity.
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { SPITTER as S, ZOMBIE, ZRANK, ZTYPE } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { fireAtSol } from '../units/proj-foe.ts';
import { P, PERCH_SOURCE } from '../units/proj-store.ts';
import { zOutfit, zPow } from './zombie-power.ts';
import { Z, ZSTATE } from './zombies.ts';

const ROW = SPECIAL_STATS.spitter;
export function trySpitter(i: number, wave: number): boolean {
  if (
    G.diff < 1.5 ||
    wave < S.from ||
    Z.type[i] !== ZTYPE.walker ||
    Z.rank[i] ||
    (Math.imul(Z.id[i], 0x85ebca6b) >>> 0) / 4294967296 >= S.share
  )
    return false;
  let n = 0;
  for (let j = 0; j < Z.n; j++)
    if (Z.rank[j] === ZRANK.spitter && Z.state[j] !== ZSTATE.dying && ++n >= S.max) return false;
  Z.rank[i] = ZRANK.spitter;
  Z.think[i] = ((Z.id[i] % 10) * S.think) / 10;
  zOutfit(i, ROW.hp, 1, false);
  return true;
}
export function spit(i: number, dt: number): void {
  if (Z.mode[i] !== ANIM.attack) {
    Z.mode[i] = ANIM.attack;
    Z.mt[i] = 0;
  }
  const prev = Z.mt[i] % ROW.rate;
  Z.mt[i] += dt;
  Z.vx[i] = Z.vz[i] = 0;
  const release = ROW.rate * ZOMBIE.hitAt;
  if (prev >= release || prev + dt < release) return;
  let n = 0;
  for (let j = 0; j < P.n; j++) if (P.own[j] === PERCH_SOURCE.acid && ++n >= S.max) return;
  const yaw = Z.yaw[i];
  const sc = Z.sc[i];
  fireAtSol(
    Z.x[i] + 0.38 * sc * Math.sin(yaw),
    1.38 * sc,
    Z.z[i] + 0.38 * sc * Math.cos(yaw),
    Z.tgt[i],
    ROW.dmg * zPow(i),
    ROW.atkType,
    S.flight,
    Z.f[i],
    PERCH_SOURCE.acid,
  );
}
