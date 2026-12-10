// Legend and artifact effects in play: who carries one, chain lightning, corpse bursts, the aura heal. No DOM.

import { healable } from './curses.ts';
import { MORNINGSTAR } from './data/artifact.ts';
import { type AtkType, SPELL_ATK } from './data/damage.ts';
import { BLOODBLADE } from './data/growth.ts';
import { HERO } from './data/hero.ts';
import { LEGEND, type LegendKey } from './data/legend.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { awakened, growthDmg } from './gear.ts';
import { heroRefresh } from './hero.ts';
import { questBoss } from './quests.ts';
import { SRC, setSrc } from './run-stats.ts';
import { SR } from './sim-rng.ts';
import { heroStatusStep } from './status.ts';
import { SOL, type Soldier } from './units.ts';
import { zDamage, zDamageArea } from './zombie-damage.ts';
import { Z, ZSTATE, zEach } from './zombies.ts';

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

// corpse bursts wait for the end of the step: a kill may land inside a zombie scan (zEach is not re-entrant)
const bursts: number[] = [];

/** Zombie i fell to the hero: the kill counts for it, and a corpse ring may make it burst. */
export function heroKill(i: number): void {
  const s = G.hero.slot >= 0 ? SOL[G.hero.slot] : undefined;
  if (s?.alive) s.kills++;
  growKill();
  if (Z.type[i] === ZTYPE.boss) questBoss();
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
    if (awakened(g)) EV.emit(E.awakened, G.hero.x, 0, G.hero.z, k);
  }
}

/** A hero shot of `dmg` landed: an awakened growth weapon heals the hero by its share. */
export function heroSteal(dmg: number): void {
  const items = G.hero.items;
  const s = G.hero.slot >= 0 ? SOL[G.hero.slot] : undefined;
  if (!s?.alive || !healable(s)) return;
  for (let k = 0; k < HERO.slots; k++) {
    const g = items[k];
    if (typeof g === 'object' && g && awakened(g)) {
      s.hp = Math.min(s.def.hp, s.hp + dmg * BLOODBLADE.steal);
      return;
    }
  }
}

/** Damages zombie i for the hero by an atk hit (skills, lightning: no armor); a kill counts for it. */
export function heroHit(i: number, dmg: number, atk: AtkType): void {
  setSrc(SRC.skill);
  if (zDamage(i, dmg, atk, false, true)) heroKill(i);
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

/** A hero shot landed on zombie i: a thunder bow may arc lightning from it. */
export function heroShotLanded(i: number): void {
  if (legendOn('thunder') && SR.hero() < T.chance) arc(i, T.jumps, T.r, T.dmg, SPELL_ATK);
}

/** Lightning from zombie i (already struck): `jumps` jumps, each to the nearest new zombie within r m, an atk hit of
 *  dmg each. */
export function arc(i: number, jumps: number, r: number, dmg: number, atk: AtkType): void {
  struck[0] = i;
  chain.n = 1;
  EV.emit(E.chain, Z.x[i], ZT[Z.type[i]].hitY * Z.sc[i], Z.z[i], 0);
  for (let j = 1; j <= jumps; j++) {
    const from = struck[j - 1] as number;
    chain.best = -1;
    chain.d2 = r * r;
    zEach(Z.x[from], Z.z[from], r, chainVisit);
    const k = chain.best;
    if (k < 0) return;
    struck[chain.n++] = k;
    EV.emit(E.chain, Z.x[k], ZT[Z.type[k]].hitY * Z.sc[k], Z.z[k], j);
    heroHit(k, dmg, atk);
  }
}

/** Soldier s fired inside the hero's aura: a watchman's cloak heals it. */
export function auraShot(s: Soldier): void {
  if (legendOn('cloak') && healable(s)) s.hp = Math.min(s.def.hp, s.hp + LEGEND.cloak.heal);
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
  heroStatusStep('late', dt);
}
