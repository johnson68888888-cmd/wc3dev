// frost knight skills (data/skills.ts): Frost Nova, Raise Ghouls, the runeblade passive freeze, Death Aura and Frost
// Wyrm.
import { hypot, lerpAngle, TAU } from '@wc3dev/core';
import { setOrder } from '@wc3dev/rts/sim';
import { healable } from './curses.ts';
import { FROSTCROWN } from './data/artifact.ts';
import { SPELL_ATK } from './data/damage.ts';
import { unitDef } from './data/def-shape.ts';
import { PERK_VAL, SKILL, type SkillKey } from './data/skills.ts';
import { UDEF, type UnitDef } from './data/units.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { blockedAt } from './grid.ts';
import { heroUnit, talentAmp, talentSum } from './hero.ts';
import { area, castEvent, heroArea } from './hero-area.ts';
import { hasPerk } from './hero-perks.ts';
import { artOn, heroHit } from './legend.ts';
import { questStun } from './quests.ts';
import { SR } from './sim-rng.ts';
import { heroStatusAdd, zStatusAdd } from './status.ts';
import { SOL, type Soldier, uGo, uSpawn } from './units.ts';
import { zNearest, zNearestExcept } from './z-nearest.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from './zombies.ts';

const WYRM_SPD = 8.5;
const WYRM_TURN = 5;
const WYRM_H = 4.6;

/** Derives a summoned Ghoul's stats at Raise Dead level `lv` (plus the 死灵潮 talent). */
export function ghoulDef(lv: number): UnitDef {
  const base = UDEF.ghoul;
  const k = SKILL.raiseghoul.scale[Math.max(0, Math.min(2, lv - 1))];
  const frenzy = hasPerk('ghoulFrenzy');
  return unitDef({
    ...base,
    hp: Math.round(base.hp * k * (frenzy ? PERK_VAL.ghoulFrenzy.hpMul : 1)),
    dmg: Math.round(base.dmg * k),
    rate: base.rate * (frenzy ? PERK_VAL.ghoulFrenzy.rateMul : 1),
  });
}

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
    zStatusAdd(i, 'stun', nv.stun);
    nv.stunned++;
  }
  heroHit(i, nv.dmg * mul, SKILL.frostnova.atkType);
}

function castNova(x: number, z: number, lv: number): void {
  const N = SKILL.frostnova;
  const art = artOn() && G.hero.kind === 'lichking';
  nv.x = x;
  nv.z = z;
  nv.r = N.r[lv - 1] + (art ? FROSTCROWN.novaR : 0);
  nv.dmg = N.dmg[lv - 1] * talentAmp('frostnova');
  nv.stun = N.stun[lv - 1] + (art ? FROSTCROWN.freezeAdd : 0);
  nv.slow = N.slow;
  nv.shatter = hasPerk('novaShatter');
  nv.stunned = 0;
  zEach(x, z, nv.r + MAX_RAD, novaVisit);
  questStun(nv.stunned);
  castEvent('frostnova', x, z, lv);
}

/** Counts living allied summoned Ghouls. */
export function activeGhouls(): number {
  let n = 0;
  for (let i = 0; i < SOL.length; i++) if (SOL[i].alive && SOL[i].def.key === 'ghoul') n++;
  return n;
}

/** A ghoul still climbing out of the ground: it cannot act yet. */
export const ghoulRising = (s: Soldier): boolean => s.ttlMax > 0 && s.ttlMax - s.ttl < SKILL.raiseghoul.rise;

function trimGhouls(makeRoom: number): void {
  const max = SKILL.raiseghoul.max;
  while (activeGhouls() + makeRoom > max) {
    let oldest: Soldier | null = null;
    for (let i = 0; i < SOL.length; i++) {
      const o = SOL[i];
      if (!o.alive || o.def.key !== 'ghoul') continue;
      if (!oldest || o.ttl < oldest.ttl) oldest = o;
    }
    if (!oldest) break;
    oldest.alive = false;
    EV.emit(E.summonPoof, oldest.x, 0, oldest.z, 0);
  }
}

function castGhouls(s: Soldier, lv: number): void {
  const R = SKILL.raiseghoul;
  const art = artOn() && G.hero.kind === 'lichking';
  const count = R.count[lv - 1] + (art ? FROSTCROWN.extraGhoul : 0);
  trimGhouls(count);
  const def = ghoulDef(lv);
  for (let k = 0; k < count; k++) {
    const a = s.yaw + (k / count) * TAU;
    const gx = s.x + Math.sin(a) * R.ring;
    const gz = s.z + Math.cos(a) * R.ring;
    const ok = !blockedAt(gx, gz);
    const g = uSpawn('ghoul', ok ? gx : s.x, ok ? gz : s.z);
    g.def = def;
    g.hp = def.hp;
    g.ttl = R.dur;
    g.ttlMax = R.dur;
    g.summonLv = lv;
    g.yaw = g.pyaw = a;
    setOrder(g.order, 'attack', g.x + Math.sin(a) * 2, g.z + Math.cos(a) * 2, g.x, g.z);
    uGo(g);
    EV.emit(E.summonPoof, g.x, 0, g.z, 1);
  }
  castEvent('raiseghoul', s.x, s.z, lv);
}

function castWyrm(s: Soldier, lv: number): void {
  const W = SKILL.frostwyrm;
  const art = artOn() && G.hero.kind === 'lichking';
  const dur = W.dur[lv - 1] + (art ? FROSTCROWN.wyrmDur : 0);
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
  heroArea(s.x, s.z, W.r, W.dmg[lv - 1] * 0.5 * talentAmp('frostwyrm'), 0, W.slow, W.atkType);
  castEvent('frostwyrm', s.x, s.z, lv);
}

const fb = { zi: -1, r: 0, slow: 0, dmg: 0 };
function frostBiteVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || Math.sqrt(d2) - ZT[Z.type[i]].rad > fb.r) return;
  zStatusAdd(i, 'slow', fb.slow);
  if (i !== fb.zi && fb.dmg > 0) heroHit(i, fb.dmg, SKILL.frostmourne.atkType, true);
}

/**
 * the runeblade passive on frost knight melee hit: chance to deal bonus magic damage, freeze target & chill neighbours.
 */
export function frostmourneProc(s: Soldier, zi: number): void {
  const lv = G.hero.skills.frostmourne;
  if (!lv || Z.state[zi] === ZSTATE.dying) return;
  const F = SKILL.frostmourne;
  const chance = F.chance[lv - 1] + (hasPerk('runeBlade') ? PERK_VAL.runeBlade : 0);
  if (SR.hero() >= chance) return;
  const dmg = F.dmg[lv - 1] * talentAmp('frostmourne');
  const harvest = hasPerk('soulHarvest');
  const r = harvest ? PERK_VAL.soulHarvest.r : F.r;
  if (Z.type[zi] !== ZTYPE.boss) {
    zStatusAdd(zi, 'stun', F.dur[lv - 1]);
    questStun(1);
  }
  zStatusAdd(zi, 'slow', F.slow);
  heroHit(zi, dmg, F.atkType);
  fb.zi = zi;
  fb.r = r;
  fb.slow = F.slow;
  fb.dmg = harvest ? dmg * PERK_VAL.soulHarvest.pct : 0;
  zEach(Z.x[zi], Z.z[zi], r + MAX_RAD, frostBiteVisit);
  if (harvest && healable(s)) s.hp = Math.min(s.def.hp, s.hp + PERK_VAL.soulHarvest.heal);
  EV.emit(E.frostBite, Z.x[zi], 0, Z.z[zi], r);
}

/** 冰甲 talent: a zombie striking the frost knight is chilled and takes cold magic damage. */
export function frostArmorHit(s: Soldier, zi: number): void {
  if (!s.def.hero || !hasPerk('frostArmor') || Z.state[zi] === ZSTATE.dying) return;
  zStatusAdd(zi, 'slow', PERK_VAL.frostArmor.slow);
  heroHit(zi, PERK_VAL.frostArmor.dmg, SPELL_ATK, true);
}

/** Death Aura movement speed multiplier for soldier s (1 outside the living frost knight's aura). */
export function deathAuraSpeed(s: Soldier): number {
  if (G.hero.slot < 0) return 1;
  const lv = G.hero.skills.deathaura;
  if (!lv) return 1;
  const r = SKILL.deathaura.r + talentSum('auraR');
  return hypot(s.x - G.hero.x, s.z - G.hero.z) <= r ? SKILL.deathaura.spd[lv - 1] : 1;
}

/** True when soldier s stands inside the living frost knight's Death Aura. */
export const inDeathAura = (s: Soldier): boolean => deathAuraSpeed(s) > 1;

/** Per step: summon expiry, Death Aura regen (+ 凋零 enemy chill/damage) and Frost Wyrm flight & freezing breath. */
export function lichStep(dt: number): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive || s.ttl <= 0) continue;
    s.ttl -= dt;
    if (s.ttl > 0) continue;
    s.alive = false;
    EV.emit(E.summonPoof, s.x, 0, s.z, 0);
  }
  deathAuraStep(dt);
  wyrmStep(dt);
}

function deathAuraStep(dt: number): void {
  const h = G.hero;
  const lv = h.skills.deathaura;
  if (!lv || !heroUnit()) return;
  const r = SKILL.deathaura.r + talentSum('auraR');
  const r2 = r * r;
  const heal = SKILL.deathaura.hps[lv - 1] * dt;
  for (let k = 0; k < SOL.length; k++) {
    const o = SOL[k];
    if (!o.alive || !healable(o) || o.hp >= o.def.hp) continue;
    const dx = o.x - h.x;
    const dz = o.z - h.z;
    if (dx * dx + dz * dz <= r2) o.hp = Math.min(o.def.hp, o.hp + heal);
  }
  if (!hasPerk('deathDecay')) return;
  const D = PERK_VAL.deathDecay;
  h.decayNext -= dt;
  if (h.decayNext > 0) return;
  h.decayNext += D.tick;
  heroArea(h.x, h.z, r, D.dps * D.tick, 0, D.slow, SPELL_ATK);
}

function wyrmBreathAt(zi: number, lv: number): void {
  const W = SKILL.frostwyrm;
  const tx = Z.x[zi];
  const tz = Z.z[zi];
  const dmg = W.dmg[lv - 1] * talentAmp('frostwyrm');
  const stun = W.stun + (hasPerk('wyrmStorm') ? PERK_VAL.wyrmStorm.stunAdd : 0);
  heroArea(tx, tz, W.r, dmg, stun, W.slow, W.atkType);
  questStun(area.stunned);
  G.hero.wyrm.tx = tx;
  G.hero.wyrm.tz = tz;
  EV.emit(E.wyrmBreath, tx, WYRM_H, tz, W.r);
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
