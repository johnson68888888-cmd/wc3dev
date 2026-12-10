// The iron guard's skills (data/skills.ts): stomp, shield wall and unbowed (both taunt), the mending aura, cleave.
import { BLD } from './buildings.ts';
import { healable } from './curses.ts';
import { FORGESHIELD } from './data/artifact.ts';
import { PERK_VAL, SKILL, type SkillKey } from './data/skills.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { wallHpChanged } from './grid.ts';
import { heroUnit, talentAmp, talentSum } from './hero.ts';
import { area, castEvent, heroArea } from './hero-area.ts';
import { hasPerk } from './hero-perks.ts';
import { artOn, heroHit } from './legend.ts';
import { questStun } from './quests.ts';
import { heroStatusAdd, heroStatusStep } from './status.ts';
import { SOL, type Soldier } from './units.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from './zombies.ts';

/** Casts one of the iron guard's active skills at level lv (castApply has set the cooldown). */
export function ironCast(key: SkillKey, s: Soldier, lv: number): void {
  if (key === 'stomp') {
    const S = SKILL.stomp;
    const art = artOn();
    const r = S.r[lv - 1] + (art ? FORGESHIELD.stompR : 0);
    const dmg = S.dmg[lv - 1] * talentAmp('stomp');
    const burn = art ? FORGESHIELD.burn : 0;
    heroArea(s.x, s.z, r, dmg, S.stun[lv - 1], 0, S.atkType, burn);
    questStun(area.stunned);
    if (hasPerk('aftershock')) {
      G.hero.echoes.push({
        x: s.x,
        z: s.z,
        r,
        dmg: dmg * PERK_VAL.aftershock.pct,
        stun: S.stun[lv - 1] * 0.5,
        burn,
        left: PERK_VAL.aftershock.delay,
      });
    }
  } else if (key === 'bulwark') {
    heroStatusAdd('bulwark', SKILL.bulwark.dur[lv - 1]);
    G.hero.thornsNext = 0;
    taunt(s, SKILL.bulwark.r, G.hero.st.bulwark);
  } else if (key === 'unbowed') {
    const art = artOn();
    heroStatusAdd('unbowed', SKILL.unbowed.dur[lv - 1] + (art ? FORGESHIELD.unbowedDur : 0));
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
    if (!b?.alive || !b.done || b.hp >= b.mhp) continue;
    const dx = b.x - x;
    const dz = b.z - z;
    if (dx * dx + dz * dz > r2) continue;
    b.hp = Math.min(b.mhp, b.hp + amt);
    if (b.def.wall) wallHpChanged(b.id);
  }
}

/** Per step: early hero statuses run down; mending aura heals buildings (and allies with mendBoost). */
export function ironStep(dt: number): void {
  const h = G.hero;
  heroStatusStep('early', dt);
  const lv = h.skills.mend;
  if (!lv || !heroUnit()) return;
  const r = SKILL.mend.r + talentSum('auraR');
  mendBuildings(h.x, h.z, r, SKILL.mend.hps[lv - 1] * dt);
  if (!hasPerk('mendBoost')) return;
  const r2 = r * r;
  const heal = PERK_VAL.mendBoost * dt;
  for (let k = 0; k < SOL.length; k++) {
    const o = SOL[k];
    if (!o.alive || !healable(o) || o.hp >= o.def.hp) continue;
    const dx = o.x - h.x;
    const dz = o.z - h.z;
    if (dx * dx + dz * dz <= r2) o.hp = Math.min(o.def.hp, o.hp + heal);
  }
}

// cleave scan: a module-level visitor, no closure per hit
const cl = { i: -1, r: 0, dmg: 0 };
function cleaveVisit(i: number, d2: number): void {
  if (i === cl.i || Z.state[i] === ZSTATE.dying || Math.sqrt(d2) - ZT[Z.type[i]].rad > cl.r) return;
  heroHit(i, cl.dmg, SKILL.cleave.atkType, true);
}
/** The hero's melee hit for dmg landed on zombie zi: cleave hurts the other zombies around it. */
export function cleave(zi: number, dmg: number): void {
  const lv = G.hero.skills.cleave;
  if (!lv) return;
  const C = SKILL.cleave;
  const r = C.r + (hasPerk('cleaveLeech') ? PERK_VAL.cleaveLeech.r : 0);
  cl.i = zi;
  cl.r = r;
  cl.dmg = dmg * C.pct[lv - 1] * talentAmp('cleave');
  zEach(Z.x[zi], Z.z[zi], r + MAX_RAD, cleaveVisit);
  EV.emit(E.cleave, Z.x[zi], 0, Z.z[zi], r);
}
