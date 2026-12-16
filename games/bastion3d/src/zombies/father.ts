// One horde hero. Existing zombie ids, targeting, stun, death, movement and saved attack clock remain authoritative.
import { CANTICLE, FATHER, HYMN_LENGTH, type Lament, verseAt } from '../data/father.ts';
import { ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { frostArmorHit } from '../heroes/lich-skills.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { inKnell } from '../sim/stasis.ts';
import { blowOn } from '../units/combat-stats.ts';
import { SOL, type Soldier, uDamage } from '../units/units.ts';
import { losFree } from '../world/flow.ts';
import { zPow } from './zombie-power.ts';
import { Z, zSpawn } from './zombies.ts';

export function spawnFather(x: number, z: number): number {
  const i = zSpawn(ZTYPE.fat, x, z, false);
  if (i < 0) return i;
  Z.rank[i] = ZRANK.father;
  Z.hp[i] = Z.mhp[i] *= FATHER.health;
  Z.sc[i] = FATHER.scale;
  Z.tint.fill(1, 3 * i, 3 * i + 3);
  return i;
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
  const hit = ZT[ZTYPE.fat].dmg * zPow(i) * skill.power;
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
  if (skill.key === CANTICLE.harvest)
    Z.hp[i] = Math.min(Z.mhp[i], Z.hp[i] + Math.min(FATHER.drainCap, Math.max(0, stolen) * FATHER.drain));
  frostArmorHit(target, i);
}
export function fatherAttack(i: number, dt: number, target: Soldier): void {
  const t = Z.mt[i];
  const v = verseAt(t);
  const end = t + dt;
  Z.vx[i] = Z.vz[i] = 0;
  Z.mt[i] = end >= HYMN_LENGTH - 1e-5 ? Math.max(0, end - HYMN_LENGTH) : end;
  if (t < v.hit - 1e-5 && end >= v.hit - 1e-5) cast(i, target, v.skill);
}
