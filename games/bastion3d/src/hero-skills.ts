// Hero skills (data/skills.ts): skill points, learning, talents, casting, cooldowns, flare patches, aura and crits.
import { hypot } from '@wc3dev/core';
import {
  type DmgSkill,
  SKILL,
  SKILL_KEYS,
  type SkillDef,
  type SkillKey,
  TALENTS,
  type TalentDef,
} from './data/skills.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { heroRefresh, heroUnit, pickedTalents } from './hero.ts';
import { SR } from './sim-rng.ts';
import { SOL, type Soldier } from './units.ts';
import { MAX_RAD, Z, ZSTATE, zDamage, zEach } from './zombies.ts';

const isSkill = (k: string): k is SkillKey => k in SKILL;

/** Skill points left: one per hero level, less the levels learnt (the ultimate costs none). */
export function skillPoints(): number {
  const spent = SKILL_KEYS.reduce((n, k) => n + (isUlt(k) ? 0 : G.hero.skills[k]), 0);
  return G.hero.level - spent;
}
const isUlt = (k: SkillKey): boolean => 'ult' in SKILL[k];

/** Why skill `key` can't be learnt (one level up) now, or ''. */
export function learnCheck(key: string): string {
  if (!isSkill(key)) return '没有这个技能';
  if (isUlt(key)) return `${G.hero.level < SKILL[key].learnAt[0] ? `${SKILL[key].learnAt[0]} 级时` : '已经'}自动领悟`;
  const lv = G.hero.skills[key];
  const need = SKILL[key].learnAt[lv];
  if (need === undefined) return '技能已满级';
  if (skillPoints() <= 0) return '没有技能点';
  return G.hero.level < need ? `英雄需要 ${need} 级` : '';
}

export function learnApply(key: SkillKey): void {
  const lv = ++G.hero.skills[key];
  EV.emit(E.heroLearn, G.hero.x, 0, G.hero.z, lv, SKILL_KEYS.indexOf(key));
}

/** Why talent `pick` of tier `tier` can't be taken now, or ''. */
export function talentCheck(tier: number, pick: number): string {
  const t = TALENTS[tier];
  if (!t || (pick !== 0 && pick !== 1)) return '没有这个天赋';
  if (G.hero.talents[tier] >= 0) return '这一层天赋已选';
  return G.hero.level < t.at ? `英雄需要 ${t.at} 级` : '';
}

export function talentApply(tier: number, pick: number): void {
  G.hero.talents[tier] = pick;
  heroRefresh();
  EV.emit(E.talentPick, G.hero.x, 0, G.hero.z, pick, tier);
}

/** Talent multipliers: skill damage, cooldowns (per cast, may allocate). */
const amp = (k: DmgSkill): number => pickedTalents().reduce((m, t) => m * (t.amp?.[k] ?? 1), 1);
const cdMul = (): number => pickedTalents().reduce((m, t) => m * (t.cdMul ?? 1), 1);
/** Talent additions: aura radius, crit odds. A plain loop: called per shot, allocates nothing. */
function talentSum(f: 'auraR' | 'crit'): number {
  let n = 0;
  for (let t = 0; t < TALENTS.length; t++) {
    const p = G.hero.talents[t];
    if (p >= 0) n += (TALENTS[t].picks[p] as TalentDef)[f] ?? 0;
  }
  return n;
}
/** Cooldown s of skill `key` at level lv (passives: 0). */
const cdOf = (key: SkillKey, lv: number): number => {
  const d: SkillDef = SKILL[key];
  return (d.cd?.[lv - 1] ?? 0) * cdMul();
};

/** Why the hero can't cast `key` at (x, z) now, or ''. */
export function castCheck(key: string, x: number, z: number): string {
  if (!isSkill(key)) return '没有这个技能';
  const s = heroUnit();
  if (!s) return '没有英雄';
  const def = SKILL[key];
  if (def.use === 'passive') return '被动技能，无需施放';
  if (!G.hero.skills[key]) return '尚未学会';
  if (G.hero.cd[key] > 0) return '技能冷却中';
  if (key === 'flare' && hypot(x - s.x, z - s.z) > SKILL.flare.range) return '距离太远';
  return Number.isFinite(x) && Number.isFinite(z) ? '' : '目标无效';
}

export function castApply(key: SkillKey, x: number, z: number): void {
  const s = heroUnit();
  if (!s) return;
  const lv = G.hero.skills[key];
  G.hero.cd[key] = cdOf(key, lv);
  if (key === 'pierce') pierce(s, x, z, lv);
  else if (key === 'flare') flare(x, z, lv);
  else if (key === 'dawn') dawn(s, lv);
}
const cast = (key: SkillKey, x: number, z: number, lv: number): void =>
  EV.emit(E.heroCast, x, 0, z, lv, SKILL_KEYS.indexOf(key));

/** Damages zombie i for the hero; a kill counts for it. */
function heroHit(i: number, dmg: number): void {
  if (zDamage(i, dmg)) {
    const s = heroUnit();
    if (s) s.kills++;
  }
}

// line / area query scratch: module-level visitors, no closure per cast
const line = { x: 0, z: 0, dx: 0, dz: 0, len: 0, w: 0, dmg: 0 };
function lineVisit(i: number): void {
  if (Z.state[i] === ZSTATE.dying) return;
  const rx = Z.x[i] - line.x;
  const rz = Z.z[i] - line.z;
  const t = rx * line.dx + rz * line.dz;
  const off = Math.abs(rx * line.dz - rz * line.dx);
  const rad = ZT[Z.type[i]].rad;
  if (t < -rad || t > line.len + rad || off > line.w + rad) return;
  heroHit(i, line.dmg);
}

/** Pierce: one arrow along the line from the hero toward (x, z), hitting every zombie it touches. */
function pierce(s: Soldier, x: number, z: number, lv: number): void {
  const d = hypot(x - s.x, z - s.z);
  const P = SKILL.pierce;
  line.dx = d > 1e-6 ? (x - s.x) / d : Math.sin(s.yaw);
  line.dz = d > 1e-6 ? (z - s.z) / d : Math.cos(s.yaw);
  line.x = s.x;
  line.z = s.z;
  line.len = P.len;
  line.w = P.width / 2;
  line.dmg = P.dmg[lv - 1] * amp('pierce');
  s.yaw = Math.atan2(line.dx, line.dz);
  const h = P.len / 2;
  zEach(s.x + line.dx * h, s.z + line.dz * h, h + P.width + MAX_RAD, lineVisit);
  cast('pierce', s.x + line.dx * P.len, s.z + line.dz * P.len, lv);
}

function flare(x: number, z: number, lv: number): void {
  const F = SKILL.flare;
  const dmg = F.dps[lv - 1] * F.tick * amp('flare');
  G.hero.zones.push({ x, z, r: F.r[lv - 1], dmg, left: F.dur, next: 0 });
  cast('flare', x, z, lv);
}

const area = { x: 0, z: 0, r: 0, dmg: 0, stun: 0, slow: 0 };
function areaVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || Math.sqrt(d2) - ZT[Z.type[i]].rad > area.r) return;
  if (area.slow > 0) Z.slow[i] = Math.max(Z.slow[i], area.slow);
  if (area.stun > 0 && Z.type[i] !== ZTYPE.boss) Z.stun[i] = Math.max(Z.stun[i], area.stun);
  heroHit(i, area.dmg);
}
/** Damages (and stuns / slows) every living zombie whose body is within r of (x, z). */
function heroArea(x: number, z: number, r: number, dmg: number, stun: number, slow: number): void {
  area.r = r;
  area.dmg = dmg;
  area.stun = stun;
  area.slow = slow;
  zEach(x, z, r + MAX_RAD, areaVisit);
}

/** Dawn: damage and stun around the hero, heal the soldiers there. */
function dawn(s: Soldier, lv: number): void {
  const D = SKILL.dawn;
  heroArea(s.x, s.z, D.r, D.dmg[lv - 1] * amp('dawn'), D.stun, 0);
  for (const o of SOL) {
    if (o.alive && hypot(o.x - s.x, o.z - s.z) <= D.r) o.hp = Math.min(o.def.hp, o.hp + D.heal[lv - 1]);
  }
  cast('dawn', s.x, s.z, lv);
}

/** Per step: cooldowns, the ultimate learnt by level, burning flare patches. */
export function skillStep(dt: number): void {
  const h = G.hero;
  for (const k of SKILL_KEYS) if (h.cd[k] > 0) h.cd[k] = Math.max(0, h.cd[k] - dt);
  if (heroUnit()) {
    const ult = SKILL.dawn.learnAt.filter((at) => h.level >= at).length;
    while (h.skills.dawn < ult) learnApply('dawn');
  }
  for (let k = h.zones.length - 1; k >= 0; k--) burn(k, dt);
}

/** Flare patch k: a tick of damage and slow every `tick` s while it lasts (the overshoot carries over). */
function burn(k: number, dt: number): void {
  const zn = G.hero.zones[k];
  const F = SKILL.flare;
  zn.next -= dt;
  while (zn.next <= 0 && zn.left > 0) {
    zn.next += F.tick;
    zn.left -= F.tick;
    heroArea(zn.x, zn.z, zn.r, zn.dmg, 0, F.tick * 2);
    EV.emit(E.flareBurn, zn.x, 0, zn.z, zn.r);
  }
  if (zn.left <= 0) G.hero.zones.splice(k, 1);
}

/** Aura: the seconds-per-shot multiplier for soldier s (1 when outside the living hero's aura). */
export function auraRate(s: Soldier): number {
  const lv = G.hero.skills.aura;
  if (!lv || G.hero.slot < 0) return 1;
  const r = SKILL.aura.r + talentSum('auraR');
  return hypot(s.x - G.hero.x, s.z - G.hero.z) <= r ? SKILL.aura.rate[lv - 1] : 1;
}

/** Instinct: the hero's shot damage, `mul` × with the skill's odds (the hero rng stream). Others: their damage. */
export function shotDmg(s: Soldier): number {
  const lv = G.hero.skills.instinct;
  if (!s.def.hero || !lv) return s.def.dmg;
  const chance = SKILL.instinct.chance[lv - 1] + talentSum('crit');
  return SR.hero() < chance ? s.def.dmg * SKILL.instinct.mul : s.def.dmg;
}
