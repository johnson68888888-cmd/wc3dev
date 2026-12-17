// Drops (data/loot.ts): kills roll gear on the loot stream and put it on the ground (pickup.ts takes it). No DOM.

import { clamp, rng } from '@wc3dev/core';
import { MAT_KEYS, type MatCost } from '../data/forge.ts';
import { GROWTH } from '../data/growth.ts';
import { type LegendKey, SIGNATURE } from '../data/legend.ts';
import { LOOT, LOOT_SRC, type LootSource, type LootSourceKey } from '../data/loot.ts';
import { Q } from '../data/quality.ts';
import { SET_DROP } from '../data/sets.ts';
import { TRIALS } from '../data/trials.ts';
import { runItem } from '../meta/run-stats.ts';
import { E, EV } from '../sim/events.ts';
import { type Drop, G } from '../sim/game-state.ts';
import type { DropId } from '../sim/ids.ts';
import { SR } from '../sim/sim-rng.ts';
import { type Gear, rollGear, rollGrowth, rollSetPiece, rollSoulbox } from './gear.ts';
import { grantJewel } from './jewels.ts';
import { autoMelts, kept, MELT, melt } from './reclaim.ts';

/** Item level of a source's drop now: the night plus its bonus and the trial level (a trial lifts the cap). */
export function lootLevel(src: LootSource): number {
  const cap = G.trial > 0 ? TRIALS.lvCap : LOOT.lvMax;
  return clamp(Math.max(1, G.wave) + src.bonus + G.trial, LOOT.lvMin, cap);
}

/** Rolls one quality from src's odds (orange odds × `boost`); non-boss orange below the gate drops purple. */
export function rollQuality(src: LootSource, lv: number, boost = 1): number {
  const w = (q: number): number => (src.odds[q] ?? 0) * (q === Q.orange ? boost : 1);
  let total = 0;
  for (let q = 0; q < src.odds.length; q++) total += w(q);
  let x = SR.loot() * total;
  let q = 0;
  while (q < src.odds.length - 1 && x >= w(q)) x -= w(q++);
  return q === Q.orange && !src.boss && lv < LOOT.orangeFrom ? Q.purple : q;
}

/** Quality of the next item from source `key`, with the purple pity, the late orange boost and the boss floor. */
function nextQuality(key: LootSourceKey, lv: number, last: boolean): number {
  const src = LOOT_SRC[key];
  const L = G.loot;
  const boost = key === 'midBoss' && G.wave >= LOOT.orangeNight && !L.orange ? LOOT.orangeBoost : 1;
  let q = rollQuality(src, lv, boost);
  if (src.pity) {
    if (L.dry >= LOOT.pityAfter) q = Math.max(q, Q.purple);
    L.dry = q >= Q.purple ? 0 : L.dry + 1;
  }
  if (key === 'king' && last) q = Math.max(q, LOOT.kingFloor);
  if (q === Q.orange) L.orange = true;
  return q;
}

/** Index of the drop to evict: the oldest of the lowest quality, recent put-downs (lock, LOOT.lockT) last. */
function evictIndex(drops: readonly Drop[]): number {
  let at = -1;
  let low = Number.POSITIVE_INFINITY;
  for (let k = 0; k < drops.length; k++) {
    const d = drops[k] as Drop;
    const q = kept(d) ? Number.POSITIVE_INFINITY : d.gear.q;
    if (q < low) {
      low = q;
      at = k;
    }
  }
  return Math.max(at, 0);
}

/** Puts gear g on the ground at (x, z); over LOOT.dropCap the oldest lowest-quality drop is salvaged to make room. */
export function dropGear(g: Gear, x: number, z: number, lock = false): void {
  if (G.loot.drops.length >= LOOT.dropCap) {
    const [d] = G.loot.drops.splice(evictIndex(G.loot.drops), 1) as [Drop];
    melt(d.gear, d.x, d.z, MELT.evict);
  }
  const id = G.loot.next++ as DropId;
  G.loot.drops.push({ id, x, z, t: G.time, gear: g, lock });
  EV.emit(E.itemDrop, x, 0, z, g.q, id);
}

/** Where drop i of n from one kill lands around (x, z). */
function scatterAt(x: number, z: number, i: number, n: number): [number, number] {
  const a = n > 1 ? (i / n) * Math.PI * 2 + SR.loot() : SR.loot() * Math.PI * 2;
  const d = n > 1 ? LOOT.scatter : SR.loot() * LOOT.scatter;
  return [x + Math.cos(a) * d, z + Math.sin(a) * d];
}

/** An item of quality q from source `key`: a non-orange one may be a set piece (one draw where sets drop). */
function rollItem(key: LootSourceKey, q: number, lv: number): Gear {
  const grow = key in GROWTH.drop ? GROWTH.drop[key as keyof typeof GROWTH.drop] : 0;
  if (grow > 0 && SR.loot() < grow && q < Q.purple) return (SR.loot() < 0.5 ? rollGrowth : rollSoulbox)(lv, SR.loot);
  const odds = key in SET_DROP.chance ? SET_DROP.chance[key as keyof typeof SET_DROP.chance] : 0;
  const set = odds > 0 && SR.loot() < odds;
  if (!set || q >= Q.orange) return rollGear(q, lv, SR.loot);
  if (LOOT_SRC[key].pity) G.loot.dry = 0; // a set piece is purple
  return rollSetPiece(lv, SR.loot);
}

/** Puts a source's materials straight into stock (they never lie on the ground). */
function stock(c: MatCost | undefined): void {
  if (c) for (const k of MAT_KEYS) G.mats[k] += c[k] ?? 0;
}

function offerLegend(lv: number, x: number, z: number): void {
  const pool: LegendKey[] = SIGNATURE[G.hero.kind].slice();
  const seed = SR.loot.state;
  const random = rng(seed);
  const { wish } = G.loot;
  const keys: LegendKey[] = [];
  if (wish) keys.push(...pool.splice(pool.indexOf(wish), 1));
  while (keys.length < 3) keys.push(...pool.splice(Math.floor(random() * pool.length), 1));
  G.loot.offers.push({ id: G.loot.next++, keys, seed, lv, x, z, wish });
}
function isChoice(g: Gear, key: LootSourceKey, last: boolean): boolean {
  return !!g.leg && G.hero.summoned && (key === 'midBoss' || (key === 'king' && last));
}
function bonusCount(rate: number, eff: number): number {
  return rate > 1 && eff > 1 ? Math.floor(eff - 1) + (SR.loot() < eff - Math.floor(eff) ? 1 : 0) : 0;
}
/** A kill of source `key` at (x, z): rolls whether and what it drops (scaled by G.rules.lootRate). */
export function lootRoll(key: LootSourceKey, x: number, z: number): void {
  const src = LOOT_SRC[key];
  stock(src.extra);
  if (src.gemChance && SR.loot() < src.gemChance) grantJewel();
  const rate = G.rules.lootRate;
  const eff = src.chance * rate;
  if (eff < 1 && SR.loot() >= eff) {
    stock(src.miss);
    return;
  }
  for (let j = 0; j < (src.gems ?? 0); j++) grantJewel();
  const lv = lootLevel(src);
  const extra = bonusCount(rate, eff);
  const count = src.n + extra;
  for (let i = 0; i < count; i++) {
    const g = rollItem(key, nextQuality(key, lv, i === count - 1), lv);
    const [dx, dz] = scatterAt(x, z, i, count);
    if (isChoice(g, key, i === count - 1)) offerLegend(lv, dx, dz);
    else if (autoMelts(g)) melt(g, dx, dz, MELT.auto);
    else dropGear(g, dx, dz);
    runItem(g.q);
  }
}
