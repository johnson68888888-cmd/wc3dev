// Shared hero-skill helpers: the cast event and area damage / stun / knockback around a point.

import type { AtkType } from './data/damage.ts';
import { SKILL_KEYS, type SkillKey } from './data/skills.ts';
import { ZOMBIE, ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { blockedCell, HALF } from './grid.ts';
import { heroHit } from './legend.ts';
import { noiseAt } from './noise.ts';
import { zStatusAdd } from './status.ts';
import { knockShove, SHOVE } from './zombie-knock.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from './zombies.ts';

/** Announces a cast of skill `key` at level lv aimed at (x, z) (view: sound, effect). */
export function castEvent(key: SkillKey, x: number, z: number, lv: number): void {
  EV.emit(E.heroCast, x, 0, z, lv, SKILL_KEYS.indexOf(key));
  noiseAt(x, z, ZOMBIE.noiseSkill);
}

// area query scratch: a module-level visitor, no closure per cast; stunned counts the last call's stuns
export const area = {
  x: 0,
  z: 0,
  r: 0,
  dmg: 0,
  stun: 0,
  slow: 0,
  burn: 0,
  stunned: 0,
  skip: -1,
  noBoon: false,
  atk: 'normal' as AtkType,
};
function areaVisit(i: number, d2: number): void {
  if (i === area.skip || Z.state[i] === ZSTATE.dying) return;
  const dist = Math.sqrt(d2);
  const rad = ZT[Z.type[i]].rad;
  if (dist - rad > area.r) return;
  if (area.slow > 0) zStatusAdd(i, 'slow', area.slow);
  if (area.burn > 0) zStatusAdd(i, 'burn', area.burn);
  if (area.stun > 0 && Z.type[i] !== ZTYPE.boss) {
    zStatusAdd(i, 'stun', area.stun);
    area.stunned++;
  }
  heroHit(i, area.dmg, area.atk, area.noBoon);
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
  noBoon = false,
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
  area.noBoon = noBoon;
  area.stunned = 0;
  zEach(x, z, r + MAX_RAD, areaVisit);
}
