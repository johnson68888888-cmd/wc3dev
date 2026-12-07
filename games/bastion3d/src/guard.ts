// Zombie scans over the soldiers (waking, targets) and camp guards' leash (data/camps.ts): chase intruders near the
// camp, else walk home and sleep. Every scan takes the zombie's index, not x / z / range: doubles passed to a call
// are boxed when V8 does not inline it, and these run for hundreds of zombies a step.
import { hypot } from '@wc3dev/core';
import { ANIM } from './anim-mode.ts';
import { CAMPS } from './data/camps.ts';
import { ZOMBIE } from './data/zombies.ts';
import { G } from './game-state.ts';
import { SOL } from './units.ts';
import { Z, ZSTATE } from './zombies.ts';

/** guardLeash results, and the unit direction home it writes (module scratch: no allocation). */
export const GUARD = { chase: 0, slept: 1, home: 2, dx: 0, dz: 0 };

/** Camp guard i keeps or picks a target among the soldiers within CAMPS.leash of its camp (any of them, so shooters
 *  from afar get chased); with none it heads home (GUARD.home, direction in GUARD.dx / dz) or, there, falls asleep
 *  at full health (GUARD.slept). */
export function guardLeash(i: number): number {
  const c = G.camps[Z.camp[i] - 1];
  const tg = Z.tgt[i] >= 0 ? SOL[Z.tgt[i]] : null;
  if (!tg?.alive || (tg.x - c.x) ** 2 + (tg.z - c.z) ** 2 >= CAMPS.leash ** 2) Z.tgt[i] = campIntruder(i, c.x, c.z);
  if (Z.tgt[i] >= 0) return GUARD.chase;
  const dx = c.x - Z.x[i];
  const dz = c.z - Z.z[i];
  const d = hypot(dx, dz);
  if (d < CAMPS.home) {
    Z.state[i] = ZSTATE.dormant;
    Z.mode[i] = ANIM.idle;
    Z.hp[i] = Z.mhp[i];
    Z.vx[i] = 0;
    Z.vz[i] = 0;
    return GUARD.slept;
  }
  GUARD.dx = dx / d;
  GUARD.dz = dz / d;
  return GUARD.home;
}

/** Index in SOL of the living soldier nearest to zombie i among those within CAMPS.leash of (cx, cz), or -1. */
function campIntruder(i: number, cx: number, cz: number): number {
  let best = -1;
  let bd = Number.POSITIVE_INFINITY;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive || (s.x - cx) ** 2 + (s.z - cz) ** 2 >= CAMPS.leash ** 2) continue;
    const d = (s.x - Z.x[i]) ** 2 + (s.z - Z.z[i]) ** 2;
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}

/** A living soldier within ZOMBIE.wakeSoldier of zombie i? */
export function soldierNear(i: number): boolean {
  const x = Z.x[i];
  const z = Z.z[i];
  const rr = ZOMBIE.wakeSoldier ** 2;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (s.alive && (s.x - x) ** 2 + (s.z - z) ** 2 < rr) return true;
  }
  return false;
}

/** Index in SOL of the nearest living soldier within ZOMBIE.solRange of zombie i, or -1. */
export function nearestSoldier(i: number): number {
  const x = Z.x[i];
  const z = Z.z[i];
  let best = -1;
  let bd = ZOMBIE.solRange ** 2;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive) continue;
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}
