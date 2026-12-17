// Legend and artifact effects in play: who carries one, chain lightning, corpse bursts, the aura heal. No DOM.

import { MORNINGSTAR } from '../data/artifact.ts';
import { BOON_VAL } from '../data/boons.ts';
import { type AtkType, SPELL_ATK } from '../data/damage.ts';
import { BLOODBLADE } from '../data/growth.ts';
import { HERO, type HeroKind } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { PERK_VAL, SKILL, SKILL_KEYS, type SkillKey } from '../data/skills.ts';
import { ZT } from '../data/zombies.ts';
import { hasShopItem, heroRefresh } from '../heroes/hero.ts';
import { hasPerk } from '../heroes/hero-perks.ts';
import { SRC, setSrc } from '../meta/run-stats.ts';
import { boonCount } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { heroStatusStep, zStatusAdd } from '../zombies/status.ts';
import { zDamage, zDamageArea } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zEach } from '../zombies/zombies.ts';
import { awakened, growthDmg } from './gear.ts';
import { skillGear } from './skill-gear.ts';
import { winterHit } from './winter.ts';

/** The hero carries an item with legend k. A plain loop: called per shot, allocates nothing. */
export function legendOn(k: LegendKey): boolean {
  const items = G.hero.items;
  for (let s = 0; s < HERO.slots; s++) {
    const it = items[s];
    if (typeof it === 'object' && it?.leg === k) return true;
  }
  return false;
}

/** The hero carries its artifact (data/artifact.ts). */
export function artOn(): boolean {
  const items = G.hero.items;
  for (let s = 0; s < HERO.slots; s++) {
    const it = items[s];
    if (typeof it === 'object' && it?.art) return true;
  }
  return false;
}

/** The hero is of kind `kind` and carries its artifact. */
export const kindArt = (kind: HeroKind): boolean => artOn() && G.hero.kind === kind;

// deferred AoE bursts (corpse ring, bladeWave / critBoom) run at end of step so zEach is never re-entrant
const bursts: number[] = [];
const waves: number[] = [];

/** Zombie i fell to the hero: counts the kill, triggers kill perks (killHeal / killReset) and corpse ring. */
export function heroKill(i: number): void {
  const s = G.hero.slot >= 0 ? SOL[G.hero.slot] : undefined;
  if (s?.alive) {
    s.kills++;
    if (hasPerk('killHeal')) s.hp = Math.min(s.def.hp, s.hp + PERK_VAL.killHeal);
  }
  if (hasPerk('killReset')) {
    const cd = G.hero.cd;
    for (let k = 0; k < SKILL_KEYS.length; k++) {
      const sk = SKILL_KEYS[k] as SkillKey;
      if (!('ult' in SKILL[sk]) && cd[sk] > 0) cd[sk] = Math.max(0, cd[sk] - PERK_VAL.killReset);
    }
  }
  const h = G.hero;
  if (h.st.bladestorm > 0 && legendOn('cyclone') && h.stormBonus < LEGEND.cyclone.max) {
    const next = Math.min(LEGEND.cyclone.max, Math.round((h.stormBonus + LEGEND.cyclone.step) * 100) / 100);
    h.st.bladestorm += next - h.stormBonus;
    h.stFull.bladestorm += next - h.stormBonus;
    h.stormBonus = next;
    EV.emit(E.relic, h.x, 0, h.z, 0, 5);
  }
  growKill();
  if (legendOn('corpse') && SR.hero() < LEGEND.corpse.chance) bursts.push(Z.x[i], Z.z[i]);
}

/** A hero kill feeds the growth gear it carries; a new attack point re-derives the hero, the cap awakens it. */
function growKill(): void {
  const items = G.hero.items;
  for (let k = 0; k < HERO.slots; k++) {
    const g = items[k];
    if (typeof g !== 'object' || g?.grow === undefined || awakened(g)) continue;
    const before = growthDmg(g);
    g.grow++;
    if (growthDmg(g) === before) continue;
    heroRefresh();
    if (awakened(g)) EV.emit(E.awakened, G.hero.x, 0, G.hero.z, 0, k);
  }
}

/** A hero shot/blow of `dmg` landed: vampiric mask, bloodlust, cleaveLeech and an awakened blood blade (not the soul
 *  box: its awakening boosts its strongest affix) heal the hero. */
export function heroSteal(dmg: number): void {
  const items = G.hero.items;
  const s = G.hero.slot >= 0 ? SOL[G.hero.slot] : undefined;
  if (!s?.alive) return;
  let share = hasShopItem('vampMask') ? (IDEF.vampMask.lifesteal ?? 0) : 0;
  const bLv = G.hero.skills.bloodlust;
  if (bLv) share += SKILL.bloodlust.steal[bLv - 1] + skillGear('bloodlust');
  if (hasPerk('cleaveLeech')) share += PERK_VAL.cleaveLeech.steal;
  for (let k = 0; k < HERO.slots; k++) {
    const g = items[k];
    if (typeof g === 'object' && g?.grow !== undefined && awakened(g)) {
      share += BLOODBLADE.steal;
      break;
    }
  }
  const flat = s.def.recovery ?? 0;
  if (share > 0 || flat) s.hp = Math.min(s.def.hp, s.hp + dmg * share + flat);
}

/** The heroPower decree's factor on the hero's skill hits (1 without it). */
export function heroSkillMul(): number {
  const bp = boonCount('heroPower');
  return bp > 0 ? 1 + BOON_VAL.heroPower.dmgMul * bp : 1;
}

/** Damages zombie i for the hero by an atk hit (skills, lightning: no armor); a kill counts for it. */
export function heroHit(
  i: number,
  dmg: number,
  atk: AtkType,
  noBoon = false,
  fire = false,
  summon = false,
  side = false,
): void {
  setSrc(SRC.skill);
  const scaled = noBoon ? dmg : dmg * heroSkillMul();
  if (zDamage(i, winterHit(i, scaled, summon), atk, false, true, fire, side)) heroKill(i);
}

// chain lightning scan: module-level visitor and scratch, no closure or array per shot
const T = LEGEND.thunder;
const struck = new Int32Array(Math.max(T.jumps, MORNINGSTAR.jumps) + 1);
const chain = { n: 0, best: -1, d2: 0 };
function chainVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || d2 >= chain.d2) return;
  for (let k = 0; k < chain.n; k++) if (struck[k] === i) return;
  chain.best = i;
  chain.d2 = d2;
}

let frostDur = 0;
const frostVisit = (j: number): void => {
  if (Z.state[j] !== ZSTATE.dying) zStatusAdd(j, 'slow', frostDur);
};

/** A hero shot/blow landed on zombie i: thunder bow, frost orb / frostTip chill, and crit AoE waves. */
export function heroShotLanded(i: number, crit = false, dmg = 0): void {
  if (legendOn('thunder') && SR.hero() < T.chance) arc(i, T.jumps, T.r, T.dmg, SPELL_ATK);
  if (hasShopItem('frostOrb')) {
    frostDur = IDEF.frostOrb.frostDur ?? 3;
    zEach(Z.x[i], Z.z[i], IDEF.frostOrb.frostR ?? 2.5, frostVisit);
  } else if (hasPerk('frostTip')) {
    frostDur = PERK_VAL.frostTip.dur;
    zEach(Z.x[i], Z.z[i], PERK_VAL.frostTip.r, frostVisit);
  }
  if (!crit || dmg <= 0) return;
  const t = LEGEND.tempest;
  if (legendOn('tempest')) arc(i, t.jumps, t.r, t.dmg, SPELL_ATK);
  if (hasPerk('bladeWave')) waves.push(Z.x[i], Z.z[i], PERK_VAL.bladeWave.r, dmg * PERK_VAL.bladeWave.pct);
  if (hasPerk('critBoom')) waves.push(Z.x[i], Z.z[i], PERK_VAL.critBoom.r, dmg * PERK_VAL.critBoom.pct);
}

/** Lightning from zombie i (already struck): `jumps` jumps to nearest new zombies within r m; returns total hits.
 *  A hero's arc hits as the hero (heroPower, hero kills); a tower's (`hero` false) as plain spell damage. */
export function arc(i: number, jumps: number, r: number, dmg: number, atk: AtkType, hero = true): number {
  struck[0] = i;
  chain.n = 1;
  EV.emit(E.chain, Z.x[i], ZT[Z.type[i]].hitY * Z.sc[i], Z.z[i], 0);
  for (let j = 1; j <= jumps; j++) {
    const from = struck[j - 1] as number;
    chain.best = -1;
    chain.d2 = r * r;
    zEach(Z.x[from], Z.z[from], r, chainVisit);
    const k = chain.best;
    if (k < 0) return chain.n;
    struck[chain.n++] = k;
    EV.emit(E.chain, Z.x[k], ZT[Z.type[k]].hitY * Z.sc[k], Z.z[k], j);
    if (hero) heroHit(k, dmg, atk);
    else zDamage(k, dmg, atk, false, true);
  }
  return chain.n;
}

/** Soldier s fired inside the hero's aura: a watchman's cloak heals it. */
export function auraShot(s: Soldier, inside = true): void {
  if (!inside && (G.hero.slot < 0 || (s.x - G.hero.x) ** 2 + (s.z - G.hero.z) ** 2 > SKILL.aura.r ** 2)) return;
  if (legendOn('cloak')) s.hp = Math.min(s.def.hp, s.hp + LEGEND.cloak.heal);
}

/** End of a step: queued corpse bursts go off (their kills do not chain), late hero statuses (dawn's ward) run down. */
export function legendStep(dt: number): void {
  const C = LEGEND.corpse;
  setSrc(SRC.skill);
  for (let k = 0; k < bursts.length; k += 2) {
    const x = bursts[k] as number;
    const z = bursts[k + 1] as number;
    zDamageArea(x, z, C.r, C.dmg, SPELL_ATK);
    EV.emit(E.corpseBurst, x, 0, z, C.r);
  }
  bursts.length = 0;
  for (let k = 0; k < waves.length; k += 4) {
    const x = waves[k] as number;
    const z = waves[k + 1] as number;
    const r = waves[k + 2] as number;
    const d = waves[k + 3] as number;
    zDamageArea(x, z, r, d, SPELL_ATK);
    EV.emit(E.cleave, x, 0, z, r);
  }
  waves.length = 0;
  heroStatusStep('late', dt);
}
