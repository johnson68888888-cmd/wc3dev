// The frost knight's Ghouls: their stats (Raise Ghouls level, 统御 from the knight, its intelligence and 魂火 stacks;
// data/summon-growth.ts), raising them, their chilling claws, the frost burst when one falls or runs out, and keeping
// their stats current at the end of each step.

import { TAU } from '@wc3dev/core';
import { setOrder } from '@wc3dev/rts/sim';
import { FROSTCROWN } from '../data/artifact.ts';
import { SPELL_ATK } from '../data/damage.ts';
import { unitDef } from '../data/def-shape.ts';
import { LEGEND } from '../data/legend.ts';
import { PERK_VAL, SKILL } from '../data/skills.ts';
import { SUMMON_GROWTH } from '../data/summon-growth.ts';
import { UDEF, type UnitDef } from '../data/units.ts';
import { HERO_ATTRS } from '../data/vitals.ts';
import { weaponBonus } from '../gear/gems.ts';
import { kindArt, legendOn } from '../gear/legend.ts';
import { skillGear } from '../gear/skill-gear.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { releaseSoldier, SOL, type Soldier, uGo, uSpawn } from '../units/units.ts';
import { blockedAt } from '../world/grid.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { heroDef } from './hero.ts';
import { area, castEvent, heroArea } from './hero-area.ts';
import { heroAttrs } from './hero-attrs.ts';
import { hasPerk } from './hero-perks.ts';
import { soulGain, soulMul } from './summon-souls.ts';

const R = SKILL.raiseghoul;
const lvIdx = (lv: number): number => Math.max(0, Math.min(R.count.length - 1, lv - 1));

/** Factor on the frost knight's summons (Ghoul hp / damage, burst, Wyrm breath): intelligence it gained past level 1
 *  and its soul stacks. */
export function summonPow(): number {
  if (G.hero.kind !== 'lichking') return 1;
  const gained = heroAttrs().int - HERO_ATTRS.lichking.base.int;
  return 1 + gained * SUMMON_GROWTH.perInt + (soulMul() - 1);
}

/** A Ghoul's stats at Raise Ghouls level `lv`: its own, scaled by the level (and 死灵潮), plus a share of the frost
 *  knight's gains over its bare level-1 numbers, all × summonPow(). */
export function ghoulDef(lv: number): UnitDef {
  const base = UDEF.ghoul;
  const k = R.scale[lvIdx(lv)];
  const F = PERK_VAL.ghoulFrenzy;
  const frenzy = hasPerk('ghoulFrenzy');
  const rate = base.rate * (frenzy ? F.rateMul : 1);
  const own = { ...base, hp: base.hp * k * (frenzy ? F.hpMul : 1), dmg: base.dmg * k, rate };
  const pow = summonPow();
  if (G.hero.kind !== 'lichking') return unitDef({ ...own, hp: Math.round(own.hp), dmg: Math.round(own.dmg) });
  const h = heroDef();
  const bare = UDEF.lichking;
  const I = SUMMON_GROWTH.inherit;
  const gain = (v: number | undefined, b: number | undefined): number => Math.max(0, (v ?? 0) - (b ?? 0));
  return unitDef({
    ...own,
    hp: Math.round((own.hp + gain(h.hp, bare.hp) * I.hp) * pow),
    dmg: Math.round((own.dmg + gain(h.dmg, bare.dmg) * I.dmg) * pow),
    armor: (base.armor ?? 0) + gain(h.armor, bare.armor) * I.armor,
    rate: own.rate * Math.min(1, h.rate / bare.rate),
    crit: (h.crit ?? 0) * I.crit,
    critMul: h.critMul ?? 2,
  });
}

/** Counts living allied summoned Ghouls. */
export function activeGhouls(): number {
  let n = 0;
  for (let i = 0; i < SOL.length; i++) if (SOL[i].alive && SOL[i].def.key === 'ghoul') n++;
  return n;
}

/** A ghoul still climbing out of the ground: it cannot act yet. */
export const ghoulRising = (s: Soldier): boolean => s.ttlMax > 0 && s.ttlMax - s.ttl < R.rise;

/** Dismisses the oldest Ghouls (no burst) until `makeRoom` more fit under the cap. */
function trimGhouls(makeRoom: number): void {
  while (activeGhouls() + makeRoom > R.max + skillGear('raiseghoul')) {
    let oldest: Soldier | null = null;
    for (let i = 0; i < SOL.length; i++) {
      const o = SOL[i];
      if (!o.alive || o.def.key !== 'ghoul') continue;
      if (!oldest || o.ttl < oldest.ttl) oldest = o;
    }
    if (!oldest) break;
    releaseSoldier(oldest);
    oldest.ttl = 0;
    EV.emit(E.summonPoof, oldest.x, 0, oldest.z, 0);
  }
}

/** Raise Ghouls at level lv: they climb out in a ring round the knight and go for the nearest zombies. */
export function castGhouls(s: Soldier, lv: number): void {
  const art = kindArt('lichking');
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

/** A Ghoul's blow landed on zombie zi: it is chilled, or the kill feeds 魂火. */
export function ghoulClaw(zi: number): void {
  if (Z.state[zi] === ZSTATE.dying) soulGain(1);
  else zStatusAdd(zi, 'slow', R.claw);
  EV.emit(E.ghoulClaw, Z.x[zi], 0, Z.z[zi]);
}

function ghoulBurst(s: Soldier): void {
  const dmg = R.burst[lvIdx(s.summonLv)] * summonPow() * (1 + weaponBonus('raiseghoul'));
  const nova = legendOn('marrow');
  heroArea(s.x, s.z, R.burstR, dmg, nova ? LEGEND.marrow.dur : 0, R.burstSlow, SPELL_ATK, 0, -1, 'summon');
  soulGain(area.killed);
  if (nova) EV.emit(E.relic, s.x, 0, s.z, R.burstR, 3);
  else EV.emit(E.ghoulBurst, s.x, 0, s.z, R.burstR);
}

/** Per step: a summon whose time runs out falls; one that fell or ran out bursts in frost. */
export function ghoulStep(dt: number): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (s.ttl <= 0) continue;
    if (s.alive) {
      s.ttl -= dt;
      if (s.ttl > 0) continue;
      releaseSoldier(s);
    }
    s.ttl = 0;
    ghoulBurst(s);
  }
}

const defs: (UnitDef | null)[] = R.count.map(() => null);
/** End of step: every living Ghoul's stats follow the knight's gear, level, talents and stacks now (a save then holds
 *  what a load rebuilds); hp beyond a lowered maximum is cut. */
export function ghoulRefresh(): void {
  defs.fill(null);
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (!s.alive || s.def.key !== 'ghoul') continue;
    const k = lvIdx(s.summonLv);
    const d = defs[k] ?? ghoulDef(k + 1);
    defs[k] = d;
    s.def = d;
    if (s.hp > d.hp) s.hp = d.hp;
  }
}
