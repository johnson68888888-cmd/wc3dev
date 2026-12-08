// Hero skills (data/skills.ts): skill points, learning, talents, casting, cooldowns, flare patches and the aura.
import { hypot } from '@wc3dev/core';
import { healable } from './curses.ts';
import { MORNINGSTAR } from './data/artifact.ts';
import { LEGEND } from './data/legend.ts';
import { type DmgSkill, SKILL, SKILL_KEYS, type SkillDef, type SkillKey, type TalentDef } from './data/skills.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G, heroKindDef } from './game-state.ts';
import { heroRefresh, heroUnit, pickedTalents } from './hero.ts';
import { arc, artOn, heroHit, legendOn } from './legend.ts';
import { questStun } from './quests.ts';
import { SOL, type Soldier } from './units.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from './zombies.ts';

const isSkill = (k: string): k is SkillKey => k in SKILL;
/** k is one of the hero's kind's skills. */
const ownSkill = (k: string): k is SkillKey => isSkill(k) && heroKindDef().skills.includes(k);

/** Skill points left: one per hero level, less the levels learnt (the ultimate costs none). */
export function skillPoints(): number {
  const spent = heroKindDef().skills.reduce((n, k) => n + (isUlt(k) ? 0 : G.hero.skills[k]), 0);
  return G.hero.level - spent;
}
const isUlt = (k: SkillKey): boolean => 'ult' in SKILL[k];

/** Why skill `key` can't be learnt (one level up) now, or ''. */
export function learnCheck(key: string): string {
  if (!ownSkill(key)) return '没有这个技能';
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
  const t = heroKindDef().talents[tier];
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
/** Talent additions to the aura radius. A plain loop: called per shot, allocates nothing. */
function talentSum(f: 'auraR'): number {
  const tiers = heroKindDef().talents;
  let n = 0;
  for (let t = 0; t < tiers.length; t++) {
    const p = G.hero.talents[t];
    if (p >= 0) n += (tiers[t].picks[p] as TalentDef)[f] ?? 0;
  }
  return n;
}
/** Cooldown s of skill `key` at level lv (passives: 0). */
const cdOf = (key: SkillKey, lv: number): number => {
  const d: SkillDef = SKILL[key];
  const cut = key === 'dawn' && legendOn('dawnplate') ? LEGEND.dawnplate.cd : 0;
  return Math.max(0, (d.cd?.[lv - 1] ?? 0) * cdMul() - cut);
};

/** Why the hero can't cast `key` at (x, z) now, or ''. */
export function castCheck(key: string, x: number, z: number): string {
  if (!ownSkill(key)) return '没有这个技能';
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

// line / area query scratch: module-level visitors, no closure per cast
// first: only note the nearest zombie on the line (best, bestT) instead of hitting each
const line = { x: 0, z: 0, dx: 0, dz: 0, len: 0, w: 0, dmg: 0, first: false, best: -1, bestT: 0 };
function lineVisit(i: number): void {
  if (Z.state[i] === ZSTATE.dying) return;
  const rx = Z.x[i] - line.x;
  const rz = Z.z[i] - line.z;
  const t = rx * line.dx + rz * line.dz;
  const off = Math.abs(rx * line.dz - rz * line.dx);
  const rad = ZT[Z.type[i]].rad;
  if (t < -rad || t > line.len + rad || off > line.w + rad) return;
  if (!line.first) heroHit(i, line.dmg);
  else if (line.best < 0 || t < line.bestT) {
    line.best = i;
    line.bestT = t;
  }
}

/** One pierce arrow from s at yaw `a`, dealing dmg to every zombie whose body touches its line; with the artifact,
 *  chain lightning from the first zombie on the line instead. */
function arrow(s: Soldier, a: number, dmg: number): void {
  const P = SKILL.pierce;
  line.first = artOn();
  line.best = -1;
  line.dx = Math.sin(a);
  line.dz = Math.cos(a);
  line.x = s.x;
  line.z = s.z;
  line.len = P.len;
  line.w = P.width / 2;
  line.dmg = dmg;
  const h = P.len / 2;
  zEach(s.x + line.dx * h, s.z + line.dz * h, h + P.width + MAX_RAD, lineVisit);
  if (line.best < 0) return;
  const M = MORNINGSTAR;
  const i = line.best;
  arc(i, M.jumps, M.r, dmg * M.dmg);
  heroHit(i, dmg * M.dmg);
}

/** Pierce: an arrow from the hero toward (x, z); a split quiver adds one to each side, weaker. */
function pierce(s: Soldier, x: number, z: number, lv: number): void {
  const P = SKILL.pierce;
  const a = hypot(x - s.x, z - s.z) > 1e-6 ? Math.atan2(x - s.x, z - s.z) : s.yaw;
  const dmg = P.dmg[lv - 1] * amp('pierce');
  s.yaw = a;
  arrow(s, a, dmg);
  if (legendOn('split')) {
    const L = LEGEND.split;
    const off = (L.angle * Math.PI) / 180;
    arrow(s, a - off, dmg * L.dmg);
    arrow(s, a + off, dmg * L.dmg);
  }
  cast('pierce', s.x + Math.sin(a) * P.len, s.z + Math.cos(a) * P.len, lv);
}

/** Flare: a burning patch; an ember heart leaves burning ground on it once it ends. */
function flare(x: number, z: number, lv: number): void {
  const F = SKILL.flare;
  const dmg = F.dps[lv - 1] * F.tick * amp('flare');
  const r = F.r[lv - 1];
  G.hero.zones.push({ x, z, r, dmg, left: F.dur, next: 0 });
  const L = LEGEND.ember;
  if (legendOn('ember')) G.hero.embers.push({ x, z, r, dmg: L.dps * F.tick, left: L.dur, next: F.dur });
  cast('flare', x, z, lv);
}

const area = { x: 0, z: 0, r: 0, dmg: 0, stun: 0, slow: 0, stunned: 0 };
function areaVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || Math.sqrt(d2) - ZT[Z.type[i]].rad > area.r) return;
  if (area.slow > 0) Z.slow[i] = Math.max(Z.slow[i], area.slow);
  if (area.stun > 0 && Z.type[i] !== ZTYPE.boss) {
    Z.stun[i] = Math.max(Z.stun[i], area.stun);
    area.stunned++;
  }
  heroHit(i, area.dmg);
}
/** Damages (and stuns / slows) every living zombie whose body is within r of (x, z). */
function heroArea(x: number, z: number, r: number, dmg: number, stun: number, slow: number): void {
  area.r = r;
  area.dmg = dmg;
  area.stun = stun;
  area.slow = slow;
  area.stunned = 0;
  zEach(x, z, r + MAX_RAD, areaVisit);
}

/** Dawn: damage and stun around the hero, heal the soldiers there. */
function dawn(s: Soldier, lv: number): void {
  const D = SKILL.dawn;
  heroArea(s.x, s.z, D.r, D.dmg[lv - 1] * amp('dawn'), D.stun + (artOn() ? MORNINGSTAR.stun : 0), 0);
  questStun(area.stunned);
  if (legendOn('dawnplate')) G.hero.ward = LEGEND.dawnplate.ward;
  for (const o of SOL) {
    if (o.alive && healable(o) && hypot(o.x - s.x, o.z - s.z) <= D.r) o.hp = Math.min(o.def.hp, o.hp + D.heal[lv - 1]);
  }
  cast('dawn', s.x, s.z, lv);
}

/** Per step: cooldowns, the ultimate learnt by level, burning flare patches. */
export function skillStep(dt: number): void {
  const h = G.hero;
  // plain loops: this runs every step (docs/rules/performance.md, hot paths)
  for (let i = 0; i < SKILL_KEYS.length; i++) {
    const k = SKILL_KEYS[i] as SkillKey;
    if (h.cd[k] > 0) h.cd[k] = Math.max(0, h.cd[k] - dt);
  }
  if (heroUnit()) {
    const ult = heroKindDef().ult;
    const lv = ultLevelAt(ult, h.level);
    while (h.skills[ult] < lv) learnApply(ult);
  }
  for (let k = h.zones.length - 1; k >= 0; k--) burn(h.zones, k, dt);
  for (let k = h.embers.length - 1; k >= 0; k--) burn(h.embers, k, dt);
}

/** The ultimate's level a hero of level `level` has learnt (one per `learnAt` entry reached). */
function ultLevelAt(ult: SkillKey, level: number): number {
  const at: readonly number[] = SKILL[ult].learnAt;
  let n = 0;
  for (let i = 0; i < at.length; i++) if (level >= (at[i] as number)) n++;
  return n;
}

type Patch = (typeof G.hero.zones)[number];
/** Patch k of `list`: a tick of damage and slow every `tick` s while it lasts (the overshoot carries over). */
function burn(list: Patch[], k: number, dt: number): void {
  const zn = list[k] as Patch;
  const F = SKILL.flare;
  zn.next -= dt;
  while (zn.next <= 0 && zn.left > 0) {
    zn.next += F.tick;
    zn.left -= F.tick;
    heroArea(zn.x, zn.z, zn.r, zn.dmg, 0, F.tick * 2);
    EV.emit(E.flareBurn, zn.x, 0, zn.z, zn.r);
  }
  if (zn.left <= 0) list.splice(k, 1);
}

/** Aura: the seconds-per-shot multiplier for soldier s (1 when outside the living hero's aura). */
export function auraRate(s: Soldier): number {
  const lv = G.hero.skills.aura;
  if (!lv || G.hero.slot < 0) return 1;
  const r = SKILL.aura.r + talentSum('auraR');
  return hypot(s.x - G.hero.x, s.z - G.hero.z) <= r ? SKILL.aura.rate[lv - 1] : 1;
}
