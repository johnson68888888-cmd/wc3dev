// Deterministic equipment and material stock hashes, shared by carried and ground loot.
import type { Hasher } from '@wc3dev/core';
import { MAT_KEYS } from '../data/forge.ts';
import type { Gear } from '../gear/gear.ts';
import { G } from '../sim/game-state.ts';

export function materialHash(h: Hasher): void {
  // Three forge resources, followed by a sparse, zero-terminated list of jewel grades.
  h.num(G.mats.scrap).num(G.mats.dust).num(G.mats.essence);
  for (let i = 3; i < MAT_KEYS.length; i++) {
    const n = G.mats[MAT_KEYS[i]];
    if (n) h.num(i).num(n);
  }
  h.num(0);
}

export function gearHash(h: Hasher, g: Gear): void {
  h.str(g.base)
    .num(g.q)
    .num(g.lv)
    .str(g.leg ?? '')
    .str(g.set ?? '')
    .num(g.piece ?? -1)
    .num(g.up ?? 0)
    .num(g.heir ?? 0)
    .str(g.sock === undefined ? '-' : (g.sock ?? ''))
    .str(g.curse ?? '')
    .num(g.grow ?? -1)
    .str(JSON.stringify([g.art, g.ate, g.lock, g.quest, g.qn, g.woke, g.sk])); // the rarer fields
  if (g.ink) h.str('ink').num(g.ink.index).str(JSON.stringify(g.ink.choices));
  for (const a of g.aff) h.str(`${a.k}${a.t ?? ''}`).num(a.v);
}
