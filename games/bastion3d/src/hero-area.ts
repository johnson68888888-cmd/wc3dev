// Shared hero-skill helpers: the cast event and area damage / stun around a point.

import type { AtkType } from './data/damage.ts';
import { SKILL_KEYS, type SkillKey } from './data/skills.ts';
import { ZOMBIE, ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { heroHit } from './legend.ts';
import { noiseAt } from './noise.ts';
import { zStatusAdd } from './status.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from './zombies.ts';

/** Announces a cast of skill `key` at level lv aimed at (x, z) (view: sound, effect). */
export function castEvent(key: SkillKey, x: number, z: number, lv: number): void {
  EV.emit(E.heroCast, x, 0, z, lv, SKILL_KEYS.indexOf(key));
  noiseAt(x, z, ZOMBIE.noiseSkill);
}

// area query scratch: a module-level visitor, no closure per cast; stunned counts the last call's stuns
export const area = { x: 0, z: 0, r: 0, dmg: 0, stun: 0, slow: 0, burn: 0, stunned: 0, atk: 'normal' as AtkType };
function areaVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || Math.sqrt(d2) - ZT[Z.type[i]].rad > area.r) return;
  if (area.slow > 0) zStatusAdd(i, 'slow', area.slow);
  if (area.burn > 0) zStatusAdd(i, 'burn', area.burn);
  if (area.stun > 0 && Z.type[i] !== ZTYPE.boss) {
    zStatusAdd(i, 'stun', area.stun);
    area.stunned++;
  }
  heroHit(i, area.dmg, area.atk);
}
/** Damages by an atk hit (and stuns / slows) every living zombie whose body is within r of (x, z). */
export function heroArea(
  x: number,
  z: number,
  r: number,
  dmg: number,
  stun: number,
  slow: number,
  atk: AtkType,
  burn = 0,
): void {
  area.r = r;
  area.atk = atk;
  area.dmg = dmg;
  area.stun = stun;
  area.slow = slow;
  area.burn = burn;
  area.stunned = 0;
  zEach(x, z, r + MAX_RAD, areaVisit);
}
