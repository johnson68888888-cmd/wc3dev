// Shared hero-skill tools: the cast event, area damage / stun / knockback around a point, the line a skill sweeps,
// the aim, aura radius and aura heal.

import { hypot } from '@wc3dev/core';
import type { AtkType } from '../data/damage.ts';
import { SKILL_KEYS, type SkillKey } from '../data/skills.ts';
import { ZOMBIE, ZT, ZTYPE } from '../data/zombies.ts';
import { heroHit } from '../gear/legend.ts';
import { E, EV } from '../sim/events.ts';
import { mend } from '../units/ailments.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { blockedCell, HALF } from '../world/grid.ts';
import { provokeDecay } from '../zombies/guard.ts';
import { noiseAt } from '../zombies/noise.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { knockShove, SHOVE } from '../zombies/zombie-knock.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from '../zombies/zombies.ts';
import { talentSum } from './hero.ts';

/** Announces a cast of skill `key` at level lv aimed at (x, z) (view: sound, effect). */
export function castEvent(key: SkillKey, x: number, z: number, lv: number): void {
  EV.emit(E.heroCast, x, 0, z, lv, SKILL_KEYS.indexOf(key));
  noiseAt(x, z, ZOMBIE.noiseSkill);
}

// area query scratch: a module-level visitor, no closure per cast; stunned / killed count the last call's stuns / kills
type AreaSource = 'hero' | 'summon' | 'decay';
export const area = {
  x: 0,
  z: 0,
  r: 0,
  dmg: 0,
  stun: 0,
  slow: 0,
  burn: 0,
  hits: 0,
  stunned: 0,
  killed: 0,
  skip: -1,
  source: 'hero' as AreaSource,
  atk: 'normal' as AtkType,
};
function areaVisit(i: number, d2: number): void {
  if (i === area.skip || Z.state[i] === ZSTATE.dying) return;
  const dist = Math.sqrt(d2);
  const rad = ZT[Z.type[i]].rad;
  if (dist - rad > area.r) return;
  area.hits++;
  if (area.slow > 0) zStatusAdd(i, 'slow', area.slow);
  if (area.burn > 0) zStatusAdd(i, 'burn', area.burn);
  if (area.stun > 0 && Z.type[i] !== ZTYPE.boss) {
    zStatusAdd(i, 'stun', area.stun);
    area.stunned++;
  }
  const before = Z.hp[i];
  heroHit(i, area.dmg, area.atk, area.burn > 0, area.source === 'summon');
  if (Z.state[i] === ZSTATE.dying) area.killed++;
  else if (area.source === 'decay' && Z.hp[i] < before) provokeDecay(i, area.slow);
  if (Z.state[i] === ZSTATE.dying || area.dmg <= 0 || area.slow > 0) return;
  const len = knockShove(Z.x[i] - area.x, Z.z[i] - area.z, dist, area.r, rad);
  if (!len) return;
  const nx = Z.x[i] + SHOVE.x * 1.25;
  const nz = Z.z[i] + SHOVE.z * 1.25;
  if (!blockedCell(Math.floor(nx + HALF), Math.floor(nz + HALF))) {
    Z.x[i] = nx;
    Z.z[i] = nz;
  }
}
/** Damages by an atk hit (and stuns / slows / shoves) every living zombie whose body is within r of (x, z). */
export function heroArea(
  x: number,
  z: number,
  r: number,
  dmg: number,
  stun: number,
  slow: number,
  atk: AtkType,
  burn = 0,
  skip = -1,
  source: AreaSource = 'hero',
): void {
  area.x = x;
  area.z = z;
  area.r = r;
  area.atk = atk;
  area.dmg = dmg;
  area.stun = stun;
  area.slow = slow;
  area.burn = burn;
  area.skip = skip;
  area.source = source;
  area.hits = 0;
  area.stunned = 0;
  area.killed = 0;
  zEach(x, z, r + MAX_RAD, areaVisit);
}

/** The line a skill sweeps: from (x, z) along the unit direction (dx, dz) for len m, w m either side. */
export const sweep = { x: 0, z: 0, dx: 0, dz: 0, len: 0, w: 0 };
/** How far along `sweep` zombie i lies when its body touches the line (it may start up to its radius behind), else
 *  NaN. */
export function sweepT(i: number): number {
  const rx = Z.x[i] - sweep.x;
  const rz = Z.z[i] - sweep.z;
  const t = rx * sweep.dx + rz * sweep.dz;
  const off = Math.abs(rx * sweep.dz - rz * sweep.dx);
  const rad = ZT[Z.type[i]].rad;
  return t < -rad || t > sweep.len + rad || off > sweep.w + rad ? Number.NaN : t;
}

/** Yaw from soldier s toward (x, z); its own yaw when the point is where it stands. */
export const aimYaw = (s: Soldier, x: number, z: number): number =>
  hypot(x - s.x, z - s.z) > 1e-6 ? Math.atan2(x - s.x, z - s.z) : s.yaw;

/** Radius of a hero aura of base radius `base`, with the aura-radius talents. */
export const auraRadius = (base: number): number => base + talentSum('auraR');

/** Heals every living, healable, hurt soldier within r m of (x, z) by amt hp (up to full). */
export function healSoldiers(x: number, z: number, r: number, amt: number): void {
  const r2 = r * r;
  for (let k = 0; k < SOL.length; k++) {
    const o = SOL[k];
    if (!o.alive || o.hp >= o.def.hp) continue;
    const dx = o.x - x;
    const dz = o.z - z;
    if (dx * dx + dz * dz <= r2) mend(o, amt);
  }
}
