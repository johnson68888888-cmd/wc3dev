// Cursed gear in play (data/curses.ts): its price on the hero, purifying at a shop (rolls: curse-roll.ts). No DOM.

import { CURSE, CURSED } from '../data/curses.ts';
import { HERO } from '../data/hero.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { curseScale } from './curse-roll.ts';
import type { Gear } from './gear.ts';

/** The hero carries a cursed item whose curse has flag f. A plain loop: called per heal, allocates nothing. */
export function cursed(f: 'noHeal' | 'drain'): boolean {
  const items = G.hero.items;
  for (let s = 0; s < HERO.slots; s++) {
    const it = items[s];
    if (typeof it === 'object' && it?.curse && CURSE[it.curse][f]) return true;
  }
  return false;
}
/** Whether soldier s may be healed now (a thirst curse blocks the hero's heals). */
export const healable = (s: { def: { hero?: boolean } }): boolean => !s.def.hero || !cursed('noHeal');

/** Per step: a bleeding curse drains the living hero, down to its floor. */
export function curseStep(dt: number): void {
  const s = G.hero.slot >= 0 ? SOL[G.hero.slot] : undefined;
  if (!s?.alive || !cursed('drain')) return;
  const C = CURSE.bleed;
  const floor = s.def.hp * (C.floor ?? 0);
  if (s.hp > floor) s.hp = Math.max(floor, s.hp - s.def.hp * (C.drain ?? 0) * dt);
}

/** Net hp per s of soldier s from regen and the hero's bleeding curse (what HpLine shows; negative while it drains). */
export function hpRate(s: { hp: number; def: { hero?: boolean; hp: number; regen: number } }): number {
  const regen = healable(s) ? s.def.regen : 0;
  if (!s.def.hero || !cursed('drain') || s.hp <= s.def.hp * (CURSE.bleed.floor ?? 0)) return regen;
  return regen - s.def.hp * (CURSE.bleed.drain ?? 0);
}

/** Gold to purify g. */
export const purifyGold = (g: Gear): number => CURSED.gold + CURSED.perLv * g.lv;

/** Lifts g's curse: its affixes keep CURSED.keep of their values. */
export function purify(g: Gear): void {
  wallet(HUMAN).gold -= purifyGold(g);
  delete g.curse;
  curseScale(g, CURSED.keep);
  EV.emit(E.purified, G.hero.x, 0, G.hero.z, g.q);
}
