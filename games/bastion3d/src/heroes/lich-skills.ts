// frost knight skills (data/skills.ts): Frost Nova, Raise Ghouls, the runeblade passive freeze, Death Aura and Frost
// Wyrm.

import { hypot, lerpAngle } from '@wc3dev/core';
import { chillScale } from '../ai/horde-economy.ts';
import { STAT_CAP } from '../data/affixes.ts';
import { FROSTCROWN } from '../data/artifact.ts';
import { SPELL_ATK } from '../data/damage.ts';
import { LEGEND } from '../data/legend.ts';
import { PERK_VAL, SKILL, type SkillKey } from '../data/skills.ts';
import { SUMMON_GROWTH } from '../data/summon-growth.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { weaponBonus } from '../gear/gems.ts';
import { heroHit, kindArt, legendOn } from '../gear/legend.ts';
import { skillGear } from '../gear/skill-gear.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { mend } from '../units/ailments.ts';
import type { Soldier } from '../units/units.ts';
import { zNearest, zNearestExcept } from '../units/z-nearest.ts';
import { heroStatusAdd, zStatusAdd } from '../zombies/status.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from '../zombies/zombies.ts';
import { castGhouls, ghoulStep, summonPow } from './ghouls.ts';
import { heroDef, heroUnit, talentAmp } from './hero.ts';
import { area, auraRadius, castEvent, healSoldiers, heroArea } from './hero-area.ts';
import { hasPerk } from './hero-perks.ts';
import { relicZone } from './relic-fields.ts';
import { soulGain } from './summon-souls.ts';

const WYRM_SPD = 8.5;
const WYRM_TURN = 5;
const WYRM_H = 4.6;

/** Casts one of the frost knight's active skills at level lv (castApply has set the cooldown). */
export function lichCast(key: SkillKey, s: Soldier, x: number, z: number, lv: number): void {
  if (key === 'frostnova') castNova(x, z, lv);
  else if (key === 'raiseghoul') castGhouls(s, lv);
  else if (key === 'frostwyrm') castWyrm(s, lv);
}

const nv = { x: 0, z: 0, r: 0, dmg: 0, stun: 0, slow: 0, shatter: false, stunned: 0 };
function novaVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying) return;
  if (Math.sqrt(d2) - ZT[Z.type[i]].rad > nv.r) return;
  const chilled = Z.slow[i] > 0 || Z.stun[i] > 0;
  const mul = nv.shatter && chilled ? 1 + PERK_VAL.novaShatter : 1;
  zStatusAdd(i, 'slow', nv.slow);
  if (Z.type[i] !== ZTYPE.boss) {
    zStatusAdd(i, 'stun', nv.stun * chillScale(Z.f[i]));
    nv.stunned++;
  }
  heroHit(i, nv.dmg * mul, SKILL.frostnova.atkType);
}

function castNova(x: number, z: number, lv: number): void {
  const N = SKILL.frostnova;
  const art = kindArt('lichking');
  nv.x = x;
  nv.z = z;
  nv.r = N.r[lv - 1] + (art ? FROSTCROWN.novaR : 0) + skillGear('frostnova');
  nv.dmg = N.dmg[lv - 1] * talentAmp('frostnova') * (1 + weaponBonus('frostnova'));
  nv.stun = N.stun[lv - 1] + (art ? FROSTCROWN.freezeAdd : 0);
  nv.slow = N.slow;
  nv.shatter = hasPerk('novaShatter');
  nv.stunned = 0;
  zEach(x, z, nv.r + MAX_RAD, novaVisit);
  if (legendOn('glacier')) {
    const { r, dmg } = LEGEND.glacier;
    heroArea(x, z, r, dmg, 0, N.slow, SPELL_ATK);
    EV.emit(E.frostBite, x, 0, z, r);
  }
  castEvent('frostnova', x, z, lv);
}

function castWyrm(s: Soldier, lv: number): void {
  const W = SKILL.frostwyrm;
  const art = kindArt('lichking');
  const dur = W.dur[lv - 1] + (art ? FROSTCROWN.wyrmDur : 0) + skillGear('frostwyrm');
  const w = G.hero.wyrm;
  w.left = dur;
  w.full = dur;
  w.x = w.px = s.x;
  w.z = w.pz = s.z;
  w.yaw = w.pyaw = s.yaw;
  w.cd = W.arrive;
  w.breathT = 9;
  w.tx = s.x;
  w.tz = s.z;
  w.lv = lv;
  heroStatusAdd('frostwyrm', dur);
  heroArea(s.x, s.z, W.r, W.dmg[lv - 1] * 0.5 * talentAmp('frostwyrm'), 0, W.slow, W.atkType, 0, -1, 'summon');
  castEvent('frostwyrm', s.x, s.z, lv);
}

const fb = { zi: -1, r: 0, slow: 0, dmg: 0 };
function frostBiteVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || Math.sqrt(d2) - ZT[Z.type[i]].rad > fb.r) return;
  zStatusAdd(i, 'slow', fb.slow);
  if (i !== fb.zi && fb.dmg > 0) heroHit(i, fb.dmg, SKILL.frostmourne.atkType);
}

/**
 * the runeblade passive on frost knight melee hit: chance to deal bonus magic damage, freeze target & chill neighbours.
 */
export function frostmourneProc(s: Soldier, zi: number): void {
  const lv = G.hero.skills.frostmourne;
  if (!lv || Z.state[zi] === ZSTATE.dying) return;
  const F = SKILL.frostmourne;
  const chance = F.chance[lv - 1] + (hasPerk('runeBlade') ? PERK_VAL.runeBlade : 0) + skillGear('frostmourne');
  if (SR.hero() >= chance) return;
  const dmg = F.dmg[lv - 1] * talentAmp('frostmourne');
  const harvest = hasPerk('soulHarvest');
  const r = harvest ? PERK_VAL.soulHarvest.r : F.r;
  if (Z.type[zi] !== ZTYPE.boss) {
    zStatusAdd(zi, 'stun', F.dur[lv - 1] * chillScale(Z.f[zi]));
  }
  zStatusAdd(zi, 'slow', F.slow);
  heroHit(zi, dmg, F.atkType);
  fb.zi = zi;
  fb.r = r;
  fb.slow = F.slow;
  fb.dmg = harvest ? dmg * PERK_VAL.soulHarvest.pct : 0;
  zEach(Z.x[zi], Z.z[zi], r + MAX_RAD, frostBiteVisit);
  if (harvest) mend(s, PERK_VAL.soulHarvest.heal);
  EV.emit(E.frostBite, Z.x[zi], 0, Z.z[zi], r);
}

/** 冰甲 talent: a zombie striking the frost knight is chilled and takes cold magic damage. */
export function frostArmorHit(s: Soldier, zi: number): void {
  if (!s.def.hero || !hasPerk('frostArmor') || Z.state[zi] === ZSTATE.dying) return;
  zStatusAdd(zi, 'slow', PERK_VAL.frostArmor.slow);
  heroHit(zi, PERK_VAL.frostArmor.dmg, SPELL_ATK);
}

/** Death Aura movement speed multiplier for soldier s (1 outside the living frost knight's aura). */
export function deathAuraSpeed(s: Soldier): number {
  if (G.hero.slot < 0) return 1;
  const lv = G.hero.skills.deathaura;
  if (!lv) return 1;
  const r = auraRadius(SKILL.deathaura.r);
  return hypot(s.x - G.hero.x, s.z - G.hero.z) <= r ? SKILL.deathaura.spd[lv - 1] : 1;
}

/** True when soldier s stands inside the living frost knight's Death Aura. */
export const inDeathAura = (s: Soldier): boolean => deathAuraSpeed(s) > 1;

/** Death Aura attack interval factor of soldier s: Ghouls inside it attack faster; 1 for anyone else. */
export function deathAuraRate(s: Soldier): number {
  const lv = G.hero.skills.deathaura;
  return lv && s.def.summon && inDeathAura(s) ? SKILL.deathaura.ghoulRate[lv - 1] : 1;
}

/**
 * Per step: Ghoul expiry and bursts, Death Aura regen (+ 凋零 enemy chill/damage) and Frost Wyrm flight & freezing
 * breath.
 */
export function lichStep(dt: number): void {
  ghoulStep(dt);
  deathAuraStep(dt);
  wyrmStep(dt);
}

/** Hp per s the Death Aura gives soldiers inside it; 0 without the skill or a living hero. */
export function deathAuraHps(): number {
  const lv = G.hero.skills.deathaura;
  return lv && heroUnit() ? SKILL.deathaura.hps[lv - 1] + skillGear('deathaura') : 0;
}

function deathAuraStep(dt: number): void {
  const h = G.hero;
  const hps = deathAuraHps();
  if (!hps) return;
  const r = auraRadius(SKILL.deathaura.r);
  healSoldiers(h.x, h.z, r, hps * dt);
  if (!hasPerk('deathDecay')) return;
  const D = PERK_VAL.deathDecay;
  h.decayNext -= dt;
  if (h.decayNext > 0) return;
  h.decayNext += D.tick;
  heroArea(h.x, h.z, r, D.dps * D.tick, 0, D.slow, SPELL_ATK, 0, -1, 'decay');
}

/** One breath's damage before a crit: the skill's, plus the knight's attack share, × summonPow(). */
export const wyrmBreathBase = (lv: number): number =>
  (SKILL.frostwyrm.dmg[lv - 1] * talentAmp('frostwyrm') + heroDef().dmg * SUMMON_GROWTH.wyrmHeroDmg) * summonPow();

/** One breath's damage, critting with the knight's odds and multiplier. */
function breathDmg(lv: number): { dmg: number; crit: boolean } {
  const d = heroDef();
  const raw = wyrmBreathBase(lv);
  const c = Math.min(STAT_CAP.crit, d.crit ?? 0);
  const crit = c > 0 && SR.hero() < c;
  return { dmg: crit ? raw * (d.critMul ?? 2) : raw, crit };
}

function wyrmBreathAt(zi: number, lv: number): void {
  const W = SKILL.frostwyrm;
  const tx = Z.x[zi];
  const tz = Z.z[zi];
  const b = breathDmg(lv);
  const stun = W.stun + (hasPerk('wyrmStorm') ? PERK_VAL.wyrmStorm.stunAdd : 0);
  heroArea(tx, tz, W.r, b.dmg, stun, W.slow, W.atkType, 0, -1, 'summon');
  soulGain(area.killed);
  if (legendOn('drake')) relicZone('drake', tx, tz, W.r);
  G.hero.wyrm.tx = tx;
  G.hero.wyrm.tz = tz;
  EV.emit(E.wyrmBreath, tx, WYRM_H, tz, W.r, b.crit ? 1 : 0);
}

function wyrmStep(dt: number): void {
  const w = G.hero.wyrm;
  if (w.left <= 0) return;
  w.px = w.x;
  w.pz = w.z;
  w.pyaw = w.yaw;
  w.left = Math.max(0, w.left - dt);
  w.cd = Math.max(0, w.cd - dt);
  w.breathT += dt;
  const W = SKILL.frostwyrm;
  if (w.left <= 0 || w.full - w.left < W.arrive) return;
  const ax = G.hero.x;
  const az = G.hero.z;
  const zi = zNearest(ax, az, W.leash);
  const orb = G.time * 0.65;
  const gx = zi >= 0 ? Z.x[zi] : ax + Math.cos(orb) * 4.2;
  const gz = zi >= 0 ? Z.z[zi] : az + Math.sin(orb) * 4.2;
  const dx = gx - w.x;
  const dz = gz - w.z;
  const d = hypot(dx, dz);
  if (d > 0.2) w.yaw = lerpAngle(w.yaw, Math.atan2(dx, dz), Math.min(1, dt * WYRM_TURN));
  const stop = zi >= 0 ? W.range * 0.65 : 0.4;
  if (d > stop) {
    const step = Math.min(d - stop, WYRM_SPD * dt);
    w.x += (dx / d) * step;
    w.z += (dz / d) * step;
  }
  if (zi < 0 || d > W.range || w.cd > 0) return;
  w.cd = W.rate;
  w.breathT = 0;
  const lv = Math.max(1, w.lv);
  wyrmBreathAt(zi, lv);
  if (hasPerk('wyrmStorm')) {
    const z2 = zNearestExcept(Z.x[zi], Z.z[zi], W.range, zi);
    if (z2 >= 0) wyrmBreathAt(z2, lv);
  }
}
