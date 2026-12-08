// The soul box (data/growth.ts SOULBOX) devours gear at an altar: one inherited affix per item, awakening at max.

import { nearAltar } from './artifact.ts';
import { AFFIX } from './data/affixes.ts';
import { SOULBOX } from './data/growth.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { awakened, type Gear } from './gear.ts';
import { heroRefresh, heroUnit } from './hero.ts';
import { SR } from './sim-rng.ts';

/** The inventory slot of a soul box that can still devour, or -1. */
function hungryBox(): number {
  return G.hero.items.findIndex((it) => typeof it === 'object' && it?.ate !== undefined && !awakened(it));
}

/** Why the gear in `slot` can't be fed to the soul box now, or ''. */
export function devourCheck(slot: number): string {
  const s = heroUnit();
  if (!s) return '没有英雄';
  const g = G.hero.items[slot];
  if (typeof g !== 'object' || !g) return '只能吞噬装备';
  if (g.ate || g.grow !== undefined || g.art) return '成长装备和神器不能被吞噬';
  if (g.curse) return '诅咒装备需要先净化';
  if (hungryBox() < 0) return `没有可以吞噬的${SOULBOX.name}`;
  return nearAltar(s.x, s.z) ? '' : '英雄需要在祭坛附近';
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
  if (g.sock) G.stones[g.sock]++;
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
