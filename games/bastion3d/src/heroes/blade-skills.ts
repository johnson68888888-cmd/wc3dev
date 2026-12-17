// Blademaster active skills (windwalk, dash, bladestorm) plus timed talent perks (aftershock echoes, thorns).

import { hypot } from '@wc3dev/core';
import { FLAMEBLADE } from '../data/artifact.ts';
import { SPELL_ATK } from '../data/damage.ts';
import { LEGEND } from '../data/legend.ts';
import { PERK_VAL, SKILL, type SkillKey } from '../data/skills.ts';
import { SOLDIER } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { weaponBonus } from '../gear/gems.ts';
import { artOn, heroHit, kindArt, legendOn } from '../gear/legend.ts';
import { skillGear } from '../gear/skill-gear.ts';
import { windBlade } from '../gear/wind.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { fireProj } from '../units/projectiles.ts';
import { solMoved } from '../units/soldier-grid.ts';
import type { Soldier } from '../units/units.ts';
import { blockedAt, blockedCell, HALF } from '../world/grid.ts';
import { heroStatusAdd, zStatusAdd } from '../zombies/status.ts';
import { MAX_RAD, Z, ZSTATE, zEach, zGather, zHits } from '../zombies/zombies.ts';
import { heroUnit, talentAmp } from './hero.ts';
import { aimYaw, castEvent, heroArea, sweep, sweepT } from './hero-area.ts';
import { hasPerk } from './hero-perks.ts';
import { relicZone } from './relic-fields.ts';

/** Casts one of the blademaster's active skills at level lv (castApply has set the cooldown). */
export function bladeCast(key: SkillKey, s: Soldier, x: number, z: number, lv: number): void {
  if (key === 'windwalk') {
    heroStatusAdd('windwalk', SKILL.windwalk.dur);
    dropAggro(s.slot);
    castEvent('windwalk', s.x, s.z, lv);
  } else if (key === 'dash') {
    dashSlash(s, x, z, lv);
  } else if (key === 'bladestorm') {
    const dur = SKILL.bladestorm.dur[lv - 1] + (artOn() ? FLAMEBLADE.stormDur : 0) + skillGear('bladestorm');
    heroStatusAdd('bladestorm', dur);
    G.hero.stormBonus = 0;
    G.hero.stormNext = 0;
    castEvent('bladestorm', s.x, s.z, lv);
  }
}

/** Clears zombies currently chasing the stealthed hero. */
function dropAggro(slot: number): void {
  for (let i = 0; i < Z.n; i++) if (Z.tgt[i] === slot) Z.tgt[i] = -1;
}

const ds = { dmg: 0, kills: 0 };
function dashVisit(i: number): void {
  if (Z.state[i] === ZSTATE.dying || Number.isNaN(sweepT(i))) return;
  const was = Z.state[i];
  heroHit(i, ds.dmg, SKILL.dash.atkType);
  if (was !== ZSTATE.dying && Z.state[i] === ZSTATE.dying) ds.kills++;
}

/** Blink-slash toward (x, z) clamped to dash.range on walkable ground; slashes along the line and refunds cd. */
function dashSlash(s: Soldier, x: number, z: number, lv: number): void {
  const D = SKILL.dash;
  const dx = x - s.x;
  const dz = z - s.z;
  const d = hypot(dx, dz);
  const a = aimYaw(s, x, z);
  const ux = Math.sin(a);
  const uz = Math.cos(a);
  const want = Math.min(D.range, d > 1e-6 ? d : D.range);
  let nx = s.x;
  let nz = s.z;
  const steps = Math.max(1, Math.ceil(want * 2));
  for (let k = 1; k <= steps; k++) {
    const px = s.x + ux * ((want * k) / steps);
    const pz = s.z + uz * ((want * k) / steps);
    if (!blockedAt(px, pz)) {
      nx = px;
      nz = pz;
    }
  }
  const ox = s.x;
  const oz = s.z;
  const len = hypot(nx - ox, nz - oz);
  s.yaw = a;
  s.x = nx;
  s.z = nz;
  s.px = ox;
  s.pz = oz;
  s.path = null;
  G.hero.x = nx;
  G.hero.z = nz;
  solMoved(s.slot);
  sweep.x = ox;
  sweep.z = oz;
  sweep.dx = ux;
  sweep.dz = uz;
  sweep.len = Math.max(len, 1.5);
  sweep.w = D.width / 2;
  ds.dmg = D.dmg[lv - 1] * talentAmp('dash') * (1 + weaponBonus('dash'));
  ds.kills = 0;
  zEach((ox + nx) * 0.5, (oz + nz) * 0.5, sweep.len * 0.5 + D.width + MAX_RAD, dashVisit);
  if (ds.kills > 0) {
    const cur = G.hero.cd.dash;
    if (hasPerk('dashReset') && ds.kills >= PERK_VAL.dashReset) G.hero.cd.dash = Math.max(2.5, cur * 0.5);
    else G.hero.cd.dash = Math.max(cur * 0.6, cur - ds.kills * D.refund * (1 + skillGear('dash')));
  }
  if (legendOn('gale')) {
    const { r, dmg } = LEGEND.gale;
    heroArea(nx, nz, r, dmg, 0, 0, SPELL_ATK);
    EV.emit(E.cleave, nx, 0, nz, r);
  }
  castEvent('dash', nx, nz, lv);
}

/** Breaks windwalk stealth on a melee strike, firing the shockwave slash (and flame nova if carrying FLAMEBLADE). */
function windwalkBreak(zi: number, strikeDmg: number): void {
  const h = G.hero;
  h.st.windwalk = 0;
  h.stFull.windwalk = 0;
  windBlade(heroUnit(), zi);
  if (legendOn('mirror')) relicZone('mirror', Z.x[zi], Z.z[zi], LEGEND.mirror.r, strikeDmg * LEGEND.mirror.pct);
  const W = SKILL.windwalk;
  const art = kindArt('blademaster');
  const r = Math.max(W.r + (hasPerk('windNova') ? PERK_VAL.windNova.r : 0), art ? FLAMEBLADE.novaR : 0);
  const stun = hasPerk('windNova') ? PERK_VAL.windNova.stun : 0;
  const burn = art ? FLAMEBLADE.burn : 0;
  heroArea(Z.x[zi], Z.z[zi], r, strikeDmg * W.splash, stun, 0, W.atkType, burn, zi, true);
  EV.emit(E.cleave, Z.x[zi], 0, Z.z[zi], r);
}

const pull = { x: 0, z: 0, step: 0 };
function pullVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || Z.type[i] === ZTYPE.boss || d2 < 2.25) return;
  const d = Math.sqrt(d2);
  const f = Math.min(pull.step, d - 1.2) / d;
  const nx = Z.x[i] + (pull.x - Z.x[i]) * f;
  const nz = Z.z[i] + (pull.z - Z.z[i]) * f;
  if (!blockedCell(Math.floor(nx + HALF), Math.floor(nz + HALF))) {
    Z.x[i] = nx;
    Z.z[i] = nz;
  }
}

/** Bladestorm's radius (wider with the blademaster's artifact). */
export const stormRadius = (): number => SKILL.bladestorm.r + (kindArt('blademaster') ? FLAMEBLADE.stormR : 0);

/** Per step: bladestorm whirlwind ticks & vortex pull, thorns aura pulses, and delayed aftershock stomps. */
export function bladeStep(dt: number, frozen = false): void {
  const s = heroUnit();
  const h = G.hero;
  if (!frozen && s && h.st.bladestorm > 0) stormTick(s, dt);
  if (!frozen && s && hasPerk('thorns') && (h.st.bulwark > 0 || h.st.unbowed > 0)) thornsTick(s, dt);
  for (let k = h.echoes.length - 1; k >= 0; k--) {
    const e = h.echoes[k];
    e.left -= dt;
    if (e.left > 0) continue;
    heroArea(e.x, e.z, e.r, e.dmg, e.stun, 0, SKILL.stomp.atkType, e.burn);
    EV.emit(E.cleave, e.x, 0, e.z, e.r);
    h.echoes.splice(k, 1);
  }
}

function stormTick(s: Soldier, dt: number): void {
  const h = G.hero;
  const B = SKILL.bladestorm;
  const lv = h.skills.bladestorm;
  if (!lv) return;
  if (hasPerk('stormPull')) {
    pull.x = s.x;
    pull.z = s.z;
    pull.step = PERK_VAL.stormPull.spd * dt;
    zEach(s.x, s.z, PERK_VAL.stormPull.r, pullVisit);
  }
  const first = h.stormNext === 0;
  h.stormNext -= dt;
  if (h.stormNext > 0) return;
  h.stormNext += B.tick;
  const r = stormRadius();
  if (first) windBlade(s, -1, r);
  heroArea(s.x, s.z, r, B.dmg[lv - 1] * talentAmp('bladestorm'), 0, 0, B.atkType);
  EV.emit(E.cleave, s.x, 0, s.z, r);
}

function thornsTick(s: Soldier, dt: number): void {
  const h = G.hero;
  h.thornsNext -= dt;
  if (h.thornsNext > 0) return;
  h.thornsNext += PERK_VAL.thorns.tick;
  heroArea(s.x, s.z, PERK_VAL.thorns.r, PERK_VAL.thorns.dmg, 0, 0, SPELL_ATK);
  EV.emit(E.cleave, s.x, 0, s.z, PERK_VAL.thorns.r);
}

const SILENT_ARROW = { ...SOLDIER.arrow, sound: false };

/** Watcher multishot perk: fires extra split arrows at up to `n` other living zombies near zi. */
export function multiShot(s: Soldier, x: number, y: number, z: number, zi: number, dmg: number): void {
  if (!hasPerk('multishot')) return;
  const M = PERK_VAL.multishot;
  const n = zGather(Z.x[zi], Z.z[zi], M.r);
  const hits = zHits();
  let fired = 0;
  for (let k = 0; k < n && fired < M.n; k++) {
    const j = hits[k] as number;
    if (j === zi || Z.state[j] === ZSTATE.dying) continue;
    fireProj(x, y, z, j, dmg * M.pct, s.def.atkType, SILENT_ARROW, s.slot, false);
    fired++;
  }
}

/** Melee hero blow extras: windwalk stealth break shockwave + stunBlow bash perk. */
export function meleeHeroHit(zi: number, dmg: number, ww: boolean): void {
  if (ww) windwalkBreak(zi, dmg);
  if (hasPerk('stunBlow') && Z.state[zi] !== ZSTATE.dying && Z.type[zi] !== ZTYPE.boss) {
    if (SR.hero() < PERK_VAL.stunBlow.chance) {
      zStatusAdd(zi, 'stun', PERK_VAL.stunBlow.dur);
    }
  }
}
