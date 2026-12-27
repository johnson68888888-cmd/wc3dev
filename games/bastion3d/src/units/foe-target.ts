// Targets that are not zombies: enemy buildings (a short list per faction, rebuilt once per step) and enemy soldiers.
// Range to a building is to its footprint's edge. Sim only.

import { BoxIndex, hypot } from '@wc3dev/core';
import { BLD, type Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { FACTIONS } from '../data/factions.ts';
import { materialAt } from '../data/material.ts';
import { MORTAR } from '../data/siege.ts';
import { canHit, HUMAN, isAlly, isEnemy } from '../sim/faction.ts';
import { why } from '../sim/reason.ts';
import { HALF, N } from '../world/grid.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { SOL } from './units.ts';

/** Focus orders reserve -1 for no target, and encode building ids below it. */
export function targetCheck(id: number): string | null {
  if (id < -1) {
    const b = BLD[-2 - id];
    return b?.alive && inspectable(b) && isEnemy(HUMAN, b.f) ? null : why('targetGone');
  }
  const i = zRowOf(id, -1);
  return i < 0 || Z.state[i] === ZSTATE.dying ? why('targetGone') : null;
}

/** Living building ids of each faction (index = faction id). */
const OF: number[][] = FACTIONS.map(() => []);
/** Beside each id of OF: its middle and half its sides, four numbers a building. */
const BOX = FACTIONS.map(() => new Float64Array(4 * 64));
const SECTORS = FACTIONS.map(() => new BoxIndex(2));
const INDEX_FROM = 24;
const SHORT = Int32Array.from({ length: INDEX_FROM }, (_, i) => i);
/** foeIndex: ids written into each OF list so far. */
const ofN = new Uint32Array(FACTIONS.length);

// Skip the entire range and mortar check for soldiers with no building to attack on the map.
const hostileBuildings = new Uint8Array(FACTIONS.length);
export const hasHostileBuildings = (f: number): boolean => hostileBuildings[f] === 1;

/** Rebuilds the per-faction lists; once per step before buildings and soldiers act. */
export function foeIndex(): void {
  // written over and cut to length: emptying a list first would drop its store and allocate it again every step
  ofN.fill(0);
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.alive && b.f < OF.length) list(b);
  }
  hostileBuildings.fill(0);
  for (let f = 0; f < OF.length; f++) {
    if (ofN[f]) markTargets(f);
    OF[f].length = ofN[f];
    if (ofN[f] >= INDEX_FROM) SECTORS[f].build(ofN[f], BOX[f], -HALF, N);
  }
}

function markTargets(owner: number): void {
  for (let f = 0; f < OF.length; f++) if (canHit(f, owner)) hostileBuildings[f] = 1;
}

function list(b: Building): void {
  const n = ofN[b.f]++;
  OF[b.f][n] = b.id;
  if (BOX[b.f].length < 4 * (n + 1)) {
    const more = new Float64Array(2 * BOX[b.f].length);
    more.set(BOX[b.f]);
    BOX[b.f] = more;
  }
  const box = BOX[b.f];
  box[4 * n] = b.x;
  box[4 * n + 1] = b.z;
  box[4 * n + 2] = b.def.w / 2;
  box[4 * n + 3] = (b.def.depth ?? b.def.w) / 2;
}

/** Distance from (x, z) to building b's footprint edge (0 inside it). */
export function edgeDist(b: Building, x: number, z: number): number {
  const h = b.def.w / 2;
  return hypot(Math.max(0, Math.abs(x - b.x) - h), Math.max(0, Math.abs(z - b.z) - (b.def.depth ?? b.def.w) / 2));
}

/** The player's side only knows the enemy buildings it has scouted (b.seen); other factions know them all. */
const known = (f: number, b: Building): boolean => !isAlly(HUMAN, f) || inspectable(b);

/** AI avoids igniting friendly wood, even if a zombie wanders close to it between shots. */
export function fireSafe(f: number, x: number, z: number): boolean {
  for (const b of BLD)
    if (b.alive && isAlly(f, b.f) && materialAt(b.def.key, b.lv) === 'wood' && edgeDist(b, x, z) <= MORTAR.clearance)
      return false;
  return true;
}
function priority(b: Building, ai: boolean): number {
  if (!ai) return 0;
  const key = b.def.key;
  return key === 'spike' ? 4 : key === 'totem' ? 3 : key === 'pit' ? 2 : key === 'nest' || key === 'hive' ? 1 : 0;
}
/** Distance from (x, z) to the edge of building k of a BOX list, or -1 past r: most are far off, and the box tells
 *  without looking at the building. */
function boxDist(box: Float64Array, k: number, x: number, z: number, r: number): number {
  const dx = Math.abs(x - box[4 * k]) - box[4 * k + 2];
  if (dx > r) return -1;
  const dz = Math.abs(z - box[4 * k + 1]) - box[4 * k + 3];
  if (dz > r) return -1;
  const d = hypot(Math.max(0, dx), Math.max(0, dz));
  return d > r ? -1 : d;
}
function shortlist(g: number, x: number, z: number, r: number): number {
  return OF[g].length < INDEX_FROM ? OF[g].length : SECTORS[g].gather(x, z, r);
}
const indices = (g: number): Int32Array => (OF[g].length < INDEX_FROM ? SHORT : SECTORS[g].hits);
const cutoff = (ai: boolean, r: number, best: number): number => (ai ? r : best);

/** Id of the nearest building faction f may attack within r of (x, z) (to its edge), or -1. */
export function foeBld(x: number, z: number, r: number, f: number, siege = false, ai = false): number {
  let best = -1;
  let rank = -1;
  let bd = r;
  for (let g = 0; g < OF.length; g++) {
    if (!canHit(f, g)) continue;
    const n = shortlist(g, x, z, r);
    const slots = indices(g);
    for (let t = 0; t < n; t++) {
      const k = slots[t];
      const d = boxDist(BOX[g], k, x, z, cutoff(ai, r, bd));
      if (d < 0) continue;
      const id = OF[g][k];
      const b = BLD[id] as Building;
      const p = priority(b, ai);
      // Scout the footprint and check mortar safety only if this candidate could win.
      if (better(p, rank, d, bd) && eligible(f, b, siege, ai, d)) {
        rank = p;
        bd = d;
        best = id;
      }
    }
  }
  return best;
}

/** Slot of the nearest living soldier faction f may attack within r of (x, z), or -1. */
export function foeSol(x: number, z: number, r: number, f: number): number {
  let best = -1;
  let bd = r * r;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s?.alive || !canHit(f, s.f)) continue;
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d <= bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}

function eligible(f: number, b: Building, siege: boolean, ai: boolean, d: number): boolean {
  return known(f, b) && (!siege || (d >= MORTAR.min && (!ai || fireSafe(f, b.x, b.z))));
}

const better = (p: number, rank: number, d: number, bd: number): boolean => p > rank || (p === rank && d <= bd);
