// The iron guard's skills (data/skills.ts): stomp, shield wall and unbowed (both taunt), the mending aura, cleave.

import { BLD } from '../buildings/buildings.ts';
import { FORGESHIELD } from '../data/artifact.ts';
import { WAVE } from '../data/awakening.ts';
import { LEGEND } from '../data/legend.ts';
import { PERK_VAL, SKILL, type SkillKey } from '../data/skills.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { weaponBonus } from '../gear/gems.ts';
import { artOn, heroHit, legendOn } from '../gear/legend.ts';
import { skillGear } from '../gear/skill-gear.ts';
import { hasPowerSplash } from '../gear/upgrade.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';
import { wallHpChanged } from '../world/grid.ts';
import { heroStatusAdd, heroStatusStep, zStatusAdd } from '../zombies/status.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from '../zombies/zombies.ts';
import { heroUnit, talentAmp } from './hero.ts';
import { auraRadius, castEvent, healSoldiers, heroArea } from './hero-area.ts';
import { hasPerk } from './hero-perks.ts';
import { relicZone } from './relic-fields.ts';

function bastionHeal(s: Soldier): void {
  if (!legendOn('bastion')) return;
  const heal = Math.min(s.def.hp - s.hp, LEGEND.bastion.heal);
  s.hp += heal;
  EV.emit(E.heroHeal, s.x, 0, s.z, heal);
}

function stomp(s: Soldier, lv: number): void {
  const S = SKILL.stomp;
  const art = artOn();
  const r = S.r[lv - 1] + (art ? FORGESHIELD.stompR : 0);
  const dmg = S.dmg[lv - 1] * talentAmp('stomp') * (1 + weaponBonus('stomp'));
  const burn = art ? FORGESHIELD.burn : 0;
  const stun = S.stun[lv - 1] + skillGear('stomp');
  heroArea(s.x, s.z, r, dmg, stun, 0, S.atkType, burn);
  if (legendOn('rift')) relicZone('rift', s.x, s.z, r);
  if (hasPerk('aftershock')) {
    G.hero.echoes.push({
      x: s.x,
      z: s.z,
      r,
      dmg: dmg * PERK_VAL.aftershock.pct,
      stun: stun * 0.5,
      burn,
      left: PERK_VAL.aftershock.delay,
    });
  }
}
/** Casts one of the iron guard's active skills at level lv (castApply has set the cooldown). */
export function ironCast(key: SkillKey, s: Soldier, lv: number): void {
  if (key === 'stomp') {
    stomp(s, lv);
  } else if (key === 'bulwark') {
    heroStatusAdd('bulwark', SKILL.bulwark.dur[lv - 1] + skillGear('bulwark'));
    G.hero.thornsNext = 0;
    bastionHeal(s);
    taunt(s, SKILL.bulwark.r, G.hero.st.bulwark);
  } else if (key === 'unbowed') {
    const art = artOn();
    heroStatusAdd('unbowed', SKILL.unbowed.dur[lv - 1] + (art ? FORGESHIELD.unbowedDur : 0) + skillGear('unbowed'));
    G.hero.thornsNext = 0;
    taunt(s, SKILL.unbowed.r, G.hero.st.unbowed);
    if (art) mendBuildings(s.x, s.z, SKILL.unbowed.r, FORGESHIELD.mend);
  } else return;
  castEvent(key, s.x, s.z, lv);
}

// taunt scan: a module-level visitor, no closure per cast
const tn = { slot: -1, r2: 0, t: 0 };
function tauntVisit(i: number, d2: number): void {
  if (Z.state[i] !== ZSTATE.active || Z.type[i] === ZTYPE.boss || d2 > tn.r2) return;
  Z.tgt[i] = tn.slot;
  // seek() keeps a target until its next think, so the zombie sticks to the hero for t s
  Z.think[i] = Math.max(Z.think[i], tn.t);
}
/** Awake zombies (not the boss) within r m of hero s go for it for t s. */
function taunt(s: Soldier, r: number, t: number): void {
  tn.slot = s.slot;
  tn.r2 = r * r;
  tn.t = t;
  zEach(s.x, s.z, r, tauntVisit);
}

/** Heals every alive finished damaged building within r m of (x, z) by amt hp. */
function mendBuildings(x: number, z: number, r: number, amt: number): void {
  const r2 = r * r;
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b?.alive || !b.done || b.hp >= b.mhp || !isAlly(HUMAN, b.f)) continue;
    const dx = b.x - x;
    const dz = b.z - z;
    if (dx * dx + dz * dz > r2) continue;
    b.hp = Math.min(b.mhp, b.hp + amt);
    if (b.def.wall) wallHpChanged(b.id);
  }
}

/** Hp per s the mending aura gives finished buildings inside it; 0 without the skill or a living hero. */
export function mendHps(): number {
  const lv = G.hero.skills.mend;
  return lv && heroUnit() ? SKILL.mend.hps[lv - 1] + skillGear('mend') : 0;
}

/** Hp per s the mending aura gives soldiers inside it (mendBoost talent). */
export const mendBoostHps = (): number => (mendHps() && hasPerk('mendBoost') ? PERK_VAL.mendBoost : 0);

/** (x, z) lies inside the living iron guard's mending aura. */
export function inMendAura(x: number, z: number): boolean {
  if (!mendHps()) return false;
  const r = auraRadius(SKILL.mend.r);
  const dx = x - G.hero.x;
  const dz = z - G.hero.z;
  return dx * dx + dz * dz <= r * r;
}

/** Per step: early hero statuses run down; mending aura heals buildings (and allies with mendBoost). */
export function ironStep(dt: number): void {
  const h = G.hero;
  const ending = h.st.unbowed > 0 && h.st.unbowed <= dt;
  heroStatusStep('early', dt);
  if (ending && legendOn('resolve')) {
    const s = heroUnit();
    if (s?.alive) {
      const lv = Math.max(LEGEND.resolve.minLv, h.skills.stomp);
      ironCast('stomp', s, lv);
      EV.emit(E.relic, s.x, 0, s.z, SKILL.stomp.r[lv - 1], 4);
    }
  }
  const hps = mendHps();
  if (!hps) return;
  const r = auraRadius(SKILL.mend.r);
  mendBuildings(h.x, h.z, r, hps * dt);
  const boost = mendBoostHps();
  if (boost) healSoldiers(h.x, h.z, r, boost * dt);
}

// cleave scan: a module-level visitor, no closure per hit
const cl = { slow: 0, i: -1, r: 0, dmg: 0 };
function cleaveVisit(i: number, d2: number): void {
  if (i === cl.i || Z.state[i] === ZSTATE.dying || Math.sqrt(d2) - ZT[Z.type[i]].rad > cl.r) return;
  if (cl.slow) zStatusAdd(i, 'slow', cl.slow);
  heroHit(i, cl.dmg, SKILL.cleave.atkType, true, false, false, true);
}
/** The hero's melee hit for dmg landed on zombie zi: cleave hurts the other zombies around it. */
export function cleave(zi: number, dmg: number): void {
  const lv = G.hero.skills.cleave;
  const frost = legendOn('rime');
  const bonus =
    (heroUnit()?.def.splash ?? 0) +
    (hasPowerSplash() ? dmg * WAVE.splash : 0) +
    (legendOn('quake') ? LEGEND.quake.dmg : 0) +
    (frost ? LEGEND.rime.dmg : 0);
  if (!lv && !bonus) return;
  cl.slow = frost ? LEGEND.rime.slow : 0;
  if (frost && Z.state[zi] !== ZSTATE.dying) zStatusAdd(zi, 'slow', cl.slow);
  const C = SKILL.cleave;
  const r = C.r + (hasPerk('cleaveLeech') ? PERK_VAL.cleaveLeech.r : 0);
  cl.i = zi;
  cl.r = r;
  cl.dmg = bonus + (lv ? dmg * (C.pct[lv - 1] + skillGear('cleave')) * talentAmp('cleave') : 0);
  zEach(Z.x[zi], Z.z[zi], r + MAX_RAD, cleaveVisit);
  EV.emit(frost ? E.frostBite : E.cleave, Z.x[zi], 0, Z.z[zi], r);
}
