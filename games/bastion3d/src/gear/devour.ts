// The soul box (data/growth.ts SOULBOX) devours gear at an altar: one inherited affix per item, awakening at max.

import { AFFIX } from '../data/affixes.ts';
import { SOULBOX } from '../data/growth.ts';
import { heroRefresh, heroUnit } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { nearAltar } from './artifact.ts';
import { awakened, type Gear } from './gear.ts';
import { emptyHoles } from './gems.ts';

/** The inventory slot of a soul box that can still devour, or -1. */
function hungryBox(): number {
  return G.hero.items.findIndex((it) => typeof it === 'object' && it?.ate !== undefined && !awakened(it));
}

/** Why the soul box can't devour anything now (no hero, no hungry box, no altar nearby), or ''. */
export function devourGate(): string {
  const s = heroUnit();
  if (!s) return why('noHero');
  if (hungryBox() < 0) return why('noBox', SOULBOX.name);
  return nearAltar(s.x, s.z) ? '' : why('nearAltar');
}

/** Why the gear in `slot` can't be fed to the soul box now, or ''. */
export function devourCheck(slot: number): string {
  if (!heroUnit()) return why('noHero');
  const g = G.hero.items[slot];
  if (typeof g !== 'object' || !g) return why('onlyGear');
  if (g.ate || g.grow !== undefined || g.art) return why('noEat');
  if (g.curse) return why('cursedEat');
  if (g.keep) return why('keptGear');
  return devourGate();
}

/** The box takes one random affix of the gear in `slot` at its quality's share (a stone in it goes to the stock);
 *  the last one awakens the box, locking its strongest inherited affix. */
export function devourApply(slot: number): void {
  const b = hungryBox();
  const box = G.hero.items[b] as Gear;
  const g = G.hero.items[slot] as Gear;
  const a = g.aff[Math.floor(SR.loot() * g.aff.length)];
  const v = a ? a.v * (SOULBOX.share[g.q] ?? 1) : 0;
  const ate = box.ate as Gear['aff'];
  if (a) ate.push({ k: a.k, v: Math.round(v / AFFIX[a.k].step) * AFFIX[a.k].step || AFFIX[a.k].step });
  emptyHoles(g);
  G.hero.items[slot] = null;
  if (awakened(box)) box.lock = strongest(ate);
  heroRefresh();
  EV.emit(awakened(box) ? E.awakened : E.devoured, G.hero.x, 0, G.hero.z, ate.length, b);
}

/** Index of the affix strongest for its kind (value over its base). */
function strongest(ate: Gear['aff']): number {
  let best = 0;
  ate.forEach((a, i) => {
    const o = ate[best] as Gear['aff'][number];
    if (a.v / AFFIX[a.k].base > o.v / AFFIX[o.k].base) best = i;
  });
  return best;
}
