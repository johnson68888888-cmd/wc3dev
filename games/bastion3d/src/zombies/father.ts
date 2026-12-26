// One horde hero. Existing zombie ids, targeting, stun, death, movement and saved attack clock remain authoritative.

import { fatherEnraged, inHell } from '../boss/hell.ts';
import {
  CANTICLE,
  FATHER,
  HELL_FATHER,
  HYMN_LENGTH,
  KNELL,
  KNELL_WORDS,
  type Lament,
  verseAt,
} from '../data/father.ts';
import { ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { frostArmorHit } from '../heroes/lich-skills.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { inKnell } from '../sim/stasis.ts';
import { blowOn } from '../units/combat-stats.ts';
import { SOL, type Soldier, uDamage } from '../units/units.ts';
import { losFree } from '../world/flow.ts';
import { waveHp } from './wave-growth.ts';
import { foeOf, zPow } from './zombie-power.ts';
import { Z, zSpawn } from './zombies.ts';

export function spawnFather(x: number, z: number, final = false): number {
  const i = zSpawn(ZTYPE.fat, x, z, final, final ? G.rules.waves : 0);
  if (i < 0) return i;
  Z.rank[i] = ZRANK.father;
  // The hive hero keeps its own numbers: no wave growth.
  Z.hp[i] = Z.mhp[i] = (Z.mhp[i] / waveHp(Z.lvl[i]) / ZT[ZTYPE.fat].hp) * (final ? HELL_FATHER : foeOf(i)).hp;
  Z.lvl[i] = 0;
  Z.sc[i] = FATHER.scale;
  Z.tint.fill(1, 3 * i, 3 * i + 3);
  return i;
}

function drainLife(i: number, stolen: number): void {
  const cap = inHell() ? HELL_FATHER.drainCap : FATHER.drainCap;
  // A drain cannot undo the second phase, so crossing half health fires only once.
  const limit = fatherEnraged(i) ? Z.mhp[i] * HELL_FATHER.furyAt : Z.mhp[i];
  Z.hp[i] = Math.min(limit, Z.hp[i] + Math.min(cap, Math.max(0, stolen) * FATHER.drain));
}

function inSpell(i: number, s: Soldier, target: Soldier, skill: Lament): boolean {
  if (skill.key === CANTICLE.knell) return inKnell(target, s.x, s.z);
  const r = skill.radius;
  if (skill.key !== CANTICLE.ribs) return (s.x - target.x) ** 2 + (s.z - target.z) ** 2 <= r * r;
  const dx = target.x - Z.x[i];
  const dz = target.z - Z.z[i];
  const t = Math.min(1, Math.max(0, ((s.x - Z.x[i]) * dx + (s.z - Z.z[i]) * dz) / Math.max(0.001, dx * dx + dz * dz)));
  return (s.x - Z.x[i] - dx * t) ** 2 + (s.z - Z.z[i] - dz * t) ** 2 <= r * r;
}
function cast(i: number, target: Soldier, skill: Lament): void {
  const hit = foeOf(i).dmg * zPow(i) * skill.power;
  const f = Z.f[i];
  const angle = Math.atan2(target.x - Z.x[i], target.z - Z.z[i]);
  EV.emit(E.fatherStrike, target.x, angle, target.z, Math.hypot(target.x - Z.x[i], target.z - Z.z[i]), skill.key);
  let stolen = 0;
  if (skill.radius)
    for (const s of SOL) {
      if (!s.alive || s === target || !canHit(f, s.f) || !inSpell(i, s, target, skill)) continue;
      if (skill.key === CANTICLE.ribs && !losFree(Z.x[i], Z.z[i], s.x, s.z)) continue;
      const hp = s.hp;
      uDamage(s, hit * skill.share, 'magic', f);
      stolen += hp - Math.max(0, s.hp);
    }
  const hp = target.hp;
  blowOn(target, hit, 'magic', f);
  stolen += hp - Math.max(0, target.hp);
  if (skill.key === CANTICLE.harvest) drainLife(i, stolen);
  frostArmorHit(target, i);
}
/** After half health a new engagement opens with the full telegraph, never an instant hit. */
export function engageFather(i: number, dt: number, target: Soldier): void {
  if (Z.mode[i] !== ANIM.attack) {
    Z.mode[i] = ANIM.attack;
    Z.mt[i] = fatherEnraged(i) ? KNELL.start : 0;
    if (Z.mt[i]) EV.emit(E.knellWindup, Z.x[i], 0, Z.z[i], 0);
  }
  fatherAttack(i, dt, target);
}
export function fatherAttack(i: number, dt: number, target: Soldier): void {
  const t = Z.mt[i];
  const v = verseAt(t);
  const end = t + dt;
  if (t < KNELL_WORDS - 1e-5 && end >= KNELL_WORDS - 1e-5) EV.emit(E.knellWindup, Z.x[i], 0, Z.z[i], 0);
  if (t < KNELL.start + 1e-5 && end >= KNELL.start + 1e-5) EV.emit(E.knellWindup, Z.x[i], 0, Z.z[i], 1);
  Z.vx[i] = Z.vz[i] = 0;
  Z.mt[i] = end >= HYMN_LENGTH - 1e-5 ? Math.max(0, end - HYMN_LENGTH) : end;
  if (t < v.hit - 1e-5 && end >= v.hit - 1e-5) cast(i, target, v.skill);
}
