// Hero skills (data/skills.ts): skill points, learning, talents, casting, cooldowns, flare patches and the aura.

import { hypot } from '@wc3dev/core';
import { ISSUE } from '../ai/touch.ts';
import { MORNINGSTAR } from '../data/artifact.ts';
import { SPELL_ATK } from '../data/damage.ts';
import { LEGEND } from '../data/legend.ts';
import { PERK_VAL, SKILL, SKILL_KEYS, type SkillDef, type SkillKey } from '../data/skills.ts';
import { BURN } from '../data/status.ts';
import { healable } from '../gear/curses.ts';
import { isUltimateGem, weaponBonus } from '../gear/gems.ts';
import { arc, artOn, heroHit, legendOn } from '../gear/legend.ts';
import { questStun } from '../gear/quests.ts';
import { skillGear } from '../gear/skill-gear.ts';
import { heroPowerCdMul } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { inStasis, stasis } from '../sim/stasis.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { heroStatusAdd } from '../zombies/status.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from '../zombies/zombies.ts';
import { bladeCast, bladeStep } from './blade-skills.ts';
import { heroRefresh, heroUnit, talentAmp, talentCdMul } from './hero.ts';
import { aimYaw, area, auraRadius, castEvent, heroArea, sweep, sweepT } from './hero-area.ts';
import { manaCost } from './hero-attrs.ts';
import { hasPerk } from './hero-perks.ts';
import { ironCast, ironStep } from './iron-skills.ts';
import { lichCast, lichStep } from './lich-skills.ts';

const isSkill = (k: string): k is SkillKey => k in SKILL;
/** k is one of the hero's kind's skills. */
export const ownSkill = (k: string): k is SkillKey => isSkill(k) && heroKindDef().skills.includes(k);

/** Skill points left: one per hero level, less the levels learnt (the ultimate costs none). */
export function skillPoints(): number {
  let spent = 0;
  const skills = heroKindDef().skills;
  for (let i = 0; i < skills.length; i++) {
    const key = skills[i] as SkillKey;
    if (!isUlt(key)) spent += G.hero.skills[key];
  }
  return G.hero.level - spent;
}
const isUlt = (k: SkillKey): boolean => 'ult' in SKILL[k];

/** Why skill `key` can't be learnt (one level up) now, or ''. */
export function learnCheck(key: string): string {
  if (!ownSkill(key)) return why('noSkill');
  if (isUlt(key)) return G.hero.level < SKILL[key].learnAt[0] ? why('ultAt', SKILL[key].learnAt[0]) : why('ultHave');
  const lv = G.hero.skills[key];
  const need = SKILL[key].learnAt[lv];
  if (need === undefined) return why('skillMax');
  if (skillPoints() <= 0) return why('noPoints');
  return G.hero.level < need ? why('needLv', need) : '';
}

export function learnApply(key: SkillKey): void {
  const lv = ++G.hero.skills[key];
  EV.emit(E.heroLearn, G.hero.x, 0, G.hero.z, lv, SKILL_KEYS.indexOf(key));
}

/** Why talent `pick` of tier `tier` can't be taken now, or ''. */
export function talentCheck(tier: number, pick: number): string {
  const t = heroKindDef().talents[tier];
  if (!t || (pick !== 0 && pick !== 1)) return why('noTalent');
  if (G.hero.talents[tier] >= 0) return why('talentDone');
  return G.hero.level < t.at ? why('needLv', t.at) : '';
}

export function talentApply(tier: number, pick: number): void {
  G.hero.talents[tier] = pick;
  heroRefresh();
  EV.emit(E.talentPick, G.hero.x, +ISSUE.ai, G.hero.z, pick, tier);
}

/** Cooldown s of skill `key` at level lv (passives: 0): talents, the heroPower decree, the dawn plate. */
export const cdOf = (key: SkillKey, lv: number): number => {
  const d: SkillDef = SKILL[key];
  const cut = key === 'dawn' && legendOn('dawnplate') ? LEGEND.dawnplate.cd : 0;
  const boon = heroPowerCdMul();
  return (
    Math.max(0, (d.cd?.[lv - 1] ?? 0) * talentCdMul() * boon - cut + (key === 'dawn' ? skillGear('dawn') : 0)) *
    (1 - weaponBonus(key) * (isUltimateGem(key) ? 1 : 0))
  );
};

/** Why the hero can't cast `key` at (x, z) now, or ''. */
export function castCheck(key: string, x: number, z: number): string {
  if (!ownSkill(key)) return why('noSkill');
  const s = heroUnit();
  if (!s) return why('noHero');
  if (inStasis(stasis(), s)) return why('timeStopped');
  const def = SKILL[key];
  if (def.use === 'passive') return why('passive');
  if (!G.hero.skills[key]) return why('notLearned');
  if (G.hero.st.bladestorm > 0) return why('skillCd');
  if (G.hero.cd[key] > 0) return why('skillCd');
  if (G.hero.mp < manaCost(key)) return why('noMana');
  if (key === 'flare' && hypot(x - s.x, z - s.z) > SKILL.flare.range) return why('tooFar');
  if (key === 'frostnova' && hypot(x - s.x, z - s.z) > SKILL.frostnova.range) return why('tooFar');
  return Number.isFinite(x) && Number.isFinite(z) ? '' : why('badTarget');
}

export function castApply(key: SkillKey, x: number, z: number): void {
  const s = heroUnit();
  if (!s) return;
  const lv = G.hero.skills[key];
  G.hero.cd[key] = cdOf(key, lv);
  G.hero.mp = Math.max(0, G.hero.mp - manaCost(key));
  if (key === 'pierce') pierce(s, x, z, lv);
  else if (key === 'flare') flare(x, z, lv);
  else if (key === 'dawn') dawn(s, lv);
  else if (key === 'windwalk' || key === 'dash' || key === 'bladestorm') bladeCast(key, s, x, z, lv);
  else if (key === 'frostnova' || key === 'raiseghoul' || key === 'frostwyrm') lichCast(key, s, x, z, lv);
  else ironCast(key, s, lv);
}

// line / area query scratch: module-level visitors, no closure per cast
// first: only note the nearest zombie on the line (best, bestT) instead of hitting each
const line = {
  dmg: 0,
  first: false,
  best: -1,
  bestT: 0,
  hits: 0,
  lx: 0,
  lz: 0,
};
function lineVisit(i: number): void {
  if (Z.state[i] === ZSTATE.dying) return;
  const t = sweepT(i);
  if (Number.isNaN(t)) return;
  if (!line.first) {
    line.hits++;
    line.lx = Z.x[i];
    line.lz = Z.z[i];
    heroHit(i, line.dmg, SKILL.pierce.atkType);
  } else if (line.best < 0 || t < line.bestT) {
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
  line.hits = 0;
  sweep.dx = Math.sin(a);
  sweep.dz = Math.cos(a);
  sweep.x = s.x;
  sweep.z = s.z;
  sweep.len = P.len;
  sweep.w = P.width / 2;
  line.dmg = dmg;
  const h = P.len / 2;
  zEach(s.x + sweep.dx * h, s.z + sweep.dz * h, h + P.width + MAX_RAD, lineVisit);
  if (line.best >= 0) {
    const M = MORNINGSTAR;
    const i = line.best;
    line.lx = Z.x[i];
    line.lz = Z.z[i];
    line.hits = arc(i, M.jumps, M.r, dmg * M.dmg, SPELL_ATK);
    heroHit(i, dmg * M.dmg, SPELL_ATK);
  }
}

/** Pierce: an arrow from the hero toward (x, z); a split quiver adds one to each side, weaker. */
function pierce(s: Soldier, x: number, z: number, lv: number): void {
  const P = SKILL.pierce;
  const a = aimYaw(s, x, z);
  const dmg = P.dmg[lv - 1] * talentAmp('pierce') * (1 + weaponBonus('pierce')) * (1 + skillGear('pierce'));
  s.yaw = a;
  arrow(s, a, dmg);
  let total = line.hits;
  const ex = line.lx;
  const ez = line.lz;
  if (legendOn('split')) {
    const L = LEGEND.split;
    const off = (L.angle * Math.PI) / 180;
    arrow(s, a - off, dmg * L.dmg);
    total += line.hits;
    arrow(s, a + off, dmg * L.dmg);
    total += line.hits;
  }
  if (hasPerk('pierceBoom') && total >= PERK_VAL.pierceBoom.hits) {
    G.hero.cd.pierce *= 0.5;
    heroArea(ex, ez, PERK_VAL.pierceBoom.r, dmg * PERK_VAL.pierceBoom.pct, 0, 0, P.atkType);
    EV.emit(E.splash, ex, 0, ez, PERK_VAL.pierceBoom.r);
  }
  castEvent('pierce', s.x + Math.sin(a) * P.len, s.z + Math.cos(a) * P.len, lv);
}

/** Flare: a burning patch; meteor perk smashes on impact; ember heart leaves burning ground once it ends. */
function flare(x: number, z: number, lv: number): void {
  const F = SKILL.flare;
  const dmg = F.dps[lv - 1] * F.tick * talentAmp('flare') * (1 + weaponBonus('flare'));
  const r = F.r[lv - 1] + skillGear('flare');
  if (hasPerk('meteor')) {
    heroArea(x, z, r, PERK_VAL.meteor.dmg, PERK_VAL.meteor.stun, 0, F.atkType, BURN.dur);
    questStun(area.stunned);
    EV.emit(E.splash, x, 0, z, r);
  }
  G.hero.zones.push({ x, z, r, dmg, left: F.dur, next: 0 });
  const L = LEGEND.ember;
  if (legendOn('ember')) G.hero.embers.push({ x, z, r, dmg: L.dps * F.tick, left: L.dur, next: F.dur });
  castEvent('flare', x, z, lv);
}

/** Dawn: damage and stun around the hero, heal the soldiers there. */
function dawn(s: Soldier, lv: number): void {
  const D = SKILL.dawn;
  heroArea(s.x, s.z, D.r, D.dmg[lv - 1] * talentAmp('dawn'), D.stun + (artOn() ? MORNINGSTAR.stun : 0), 0, D.atkType);
  questStun(area.stunned);
  if (legendOn('dawnplate')) heroStatusAdd('ward', LEGEND.dawnplate.ward);
  for (const o of SOL) {
    if (o.alive && healable(o) && hypot(o.x - s.x, o.z - s.z) <= D.r) o.hp = Math.min(o.def.hp, o.hp + D.heal[lv - 1]);
  }
  castEvent('dawn', s.x, s.z, lv);
}

/** Per step: cooldowns, the ultimate learnt by level, burning flare patches, the iron guard's timers and aura. */
export function skillStep(dt: number): void {
  const h = G.hero;
  const frozen = inStasis(stasis(), heroUnit());
  // plain loops: this runs every step (docs/rules/performance.md, hot paths)
  for (let i = 0; i < SKILL_KEYS.length; i++) {
    const k = SKILL_KEYS[i] as SkillKey;
    if (!frozen && h.cd[k] > 0) h.cd[k] = Math.max(0, h.cd[k] - dt);
  }
  if (heroUnit()) {
    const ult = heroKindDef().ult;
    const lv = ultLevelAt(ult, h.level);
    while (h.skills[ult] < lv) learnApply(ult);
  }
  for (let k = h.zones.length - 1; k >= 0; k--) burn(h.zones, k, dt);
  for (let k = h.embers.length - 1; k >= 0; k--) burn(h.embers, k, dt);
  if (!frozen) ironStep(dt);
  bladeStep(dt, frozen);
  lichStep(dt);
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
    heroArea(zn.x, zn.z, zn.r, zn.dmg, 0, F.tick * 2, F.atkType, BURN.dur);
    EV.emit(E.flareBurn, zn.x, 0, zn.z, zn.r);
  }
  if (zn.left <= 0) list.splice(k, 1);
}

/** Aura: the seconds-per-shot multiplier for soldier s (1 when outside the living hero's aura / bloodlust). */
export function auraRate(s: Soldier): number {
  if (G.hero.slot < 0) return 1;
  const aLv = G.hero.skills.aura;
  const bLv = G.hero.skills.bloodlust;
  if (!aLv && !bLv) return 1;
  const r = auraRadius(aLv ? SKILL.aura.r + skillGear('aura') : SKILL.bloodlust.r);
  if (hypot(s.x - G.hero.x, s.z - G.hero.z) > r) return 1;
  return aLv ? SKILL.aura.rate[aLv - 1] : SKILL.bloodlust.rate[bLv - 1];
}
