// The iron guard's skills (data/skills.ts): stomp, shield wall and unbowed (both taunt), the mending aura, cleave.
import { hypot } from '@wc3dev/core';
import { BLD } from './buildings.ts';
import { SKILL, type SkillKey } from './data/skills.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { FLOW, wallTouched } from './grid.ts';
import { heroUnit, talentAmp, talentSum } from './hero.ts';
import { area, castEvent, heroArea } from './hero-area.ts';
import { heroHit } from './legend.ts';
import { questStun } from './quests.ts';
import { heroStatusAdd, heroStatusStep } from './status.ts';
import type { Soldier } from './units.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from './zombies.ts';

/** Casts one of the iron guard's active skills at level lv (castApply has set the cooldown). */
export function ironCast(key: SkillKey, s: Soldier, lv: number): void {
  if (key === 'stomp') {
    const S = SKILL.stomp;
    heroArea(s.x, s.z, S.r[lv - 1], S.dmg[lv - 1] * talentAmp('stomp'), S.stun[lv - 1], 0, S.atkType);
    questStun(area.stunned);
  } else if (key === 'bulwark') {
    heroStatusAdd('bulwark', SKILL.bulwark.dur[lv - 1]);
    taunt(s, SKILL.bulwark.r, G.hero.st.bulwark);
  } else if (key === 'unbowed') {
    heroStatusAdd('unbowed', SKILL.unbowed.dur[lv - 1]);
    taunt(s, SKILL.unbowed.r, G.hero.st.unbowed);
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

/** Per step: early hero statuses run down; the mending aura heals buildings near the living hero. */
export function ironStep(dt: number): void {
  const h = G.hero;
  heroStatusStep('early', dt);
  const lv = h.skills.mend;
  if (!lv || !heroUnit()) return;
  const r = SKILL.mend.r + talentSum('auraR');
  const amt = SKILL.mend.hps[lv - 1] * dt;
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b?.alive || !b.done || b.hp >= b.mhp || hypot(b.x - h.x, b.z - h.z) > r) continue;
    b.hp = Math.min(b.mhp, b.hp + amt);
    if (b.def.wall) {
      wallTouched(b.id);
      FLOW.soft = true; // wall cost depends on hp
    }
  }
}

// cleave scan: a module-level visitor, no closure per hit
const cl = { i: -1, r: 0, dmg: 0 };
function cleaveVisit(i: number, d2: number): void {
  if (i === cl.i || Z.state[i] === ZSTATE.dying || Math.sqrt(d2) - ZT[Z.type[i]].rad > cl.r) return;
  heroHit(i, cl.dmg, SKILL.cleave.atkType);
}
/** The hero's melee hit for dmg landed on zombie zi: cleave hurts the other zombies around it. */
export function cleave(zi: number, dmg: number): void {
  const lv = G.hero.skills.cleave;
  if (!lv) return;
  const C = SKILL.cleave;
  cl.i = zi;
  cl.r = C.r;
  cl.dmg = dmg * C.pct[lv - 1] * talentAmp('cleave');
  zEach(Z.x[zi], Z.z[zi], C.r + MAX_RAD, cleaveVisit);
  EV.emit(E.cleave, Z.x[zi], 0, Z.z[zi], C.r);
}
