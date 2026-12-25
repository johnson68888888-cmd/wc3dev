// Boss tramples trees: felled trees fall away from the boss and crush units under their fall line when they land.

import { type Hasher, hypot } from '@wc3dev/core';
import { hordeFull } from '../ai/horde-state.ts';
import { isFiend } from '../data/calamity-wild.ts';
import { guardOf } from '../data/hall-posts.ts';
import { BOSS_DEF as D, FELL, ZT, ZTYPE } from '../data/zombies.ts';
import { SOL, uDamage } from '../units/units.ts';
import { CELL, cellX, cellZ, fellTree, gBlock, HALF, inMap, N, trees } from '../world/grid.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from '../zombies/zombies.ts';

export interface Fall {
  x: number;
  z: number;
  dx: number;
  dz: number;
  len: number;
  t: number;
  source: number;
}
const falls: Fall[] = [];

export function crushReset(): void {
  falls.length = 0;
}

/** Pending falls as plain data (a copy). */
export const crushSave = (): Fall[] => falls.map((f) => ({ ...f }));

/** Replaces the pending falls with saved ones. */
export function crushLoad(saved: Fall[]): void {
  falls.length = 0;
  for (const f of saved) falls.push({ ...f });
}

/** Folds the pending falls into the state hash. */
export function crushHash(h: Hasher): void {
  h.num(falls.length);
  for (const f of falls) {
    h.num(f.x).num(f.z).num(f.dx).num(f.dz).num(f.len).num(f.t);
    if (hordeFull()) h.num(f.source);
  }
}

/** Distance from (px, pz) to the fall segment. */
function segDist(f: Fall, px: number, pz: number): number {
  const along = Math.max(0, Math.min(f.len, (px - f.x) * f.dx + (pz - f.z) * f.dz));
  return hypot(px - (f.x + f.dx * along), pz - (f.z + f.dz * along));
}
let cur: Fall = { x: 0, z: 0, dx: 0, dz: 0, len: 0, t: 0, source: -1 };
function crushVisit(j: number): void {
  // whoever fells trees by walking feels none of them
  if (Z.state[j] === ZSTATE.dying || Z.type[j] === ZTYPE.boss || isFiend(guardOf(Z.rank[j]))) return;
  if (segDist(cur, Z.x[j], Z.z[j]) - ZT[Z.type[j]].rad <= D.crushW) zDamage(j, D.crushDmg, 'chaos');
}

function land(f: Fall): void {
  cur = f;
  const mx = f.x + (f.dx * f.len) / 2;
  const mz = f.z + (f.dz * f.len) / 2;
  zEach(mx, mz, f.len / 2 + D.crushW + MAX_RAD, crushVisit);
  for (const s of SOL) if (s.alive && segDist(f, s.x, s.z) <= D.crushW) uDamage(s, D.crushDmg, 'chaos', f.source);
}

/** Fells the tree on cell c falling along (dx, dz), and starts its crush timer. */
function topple(c: number, tx: number, tz: number, dx: number, dz: number, source: number, r: number): void {
  const dist = hypot(dx, dz);
  if (dist > r) return;
  let s = 1;
  for (const t of trees) if (t.c === c) s = t.s;
  // Only the visual event uses an angle. Save the unit vector directly for deterministic crushing.
  fellTree(c, Math.atan2(dz, dx));
  falls.push({ x: tx, z: tz, dx: dist ? dx / dist : 1, dz: dist ? dz / dist : 0, len: FELL.reach * s, t: 0, source });
}

/** Fells every tree whose cell centre is within `reach` m of (x, z), falling away from that point. */
export function trampleTrees(x: number, z: number, source = -1, reach: number = D.trampleR): void {
  const ix = Math.floor(x + HALF);
  const iz = Math.floor(z + HALF);
  const r = Math.ceil(reach);
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      const c = (iz + dz) * N + ix + dx;
      if (!inMap(ix + dx, iz + dz) || gBlock[c] !== CELL.tree) continue;
      const tx = cellX(c);
      const tz = cellZ(c);
      topple(c, tx, tz, tx - x, tz - z, source, reach);
    }
  }
}

/** Ticks the fall timers; a tree crushes what lies under it when it lands. */
export function crushStep(dt: number): void {
  let n = 0;
  for (let i = 0; i < falls.length; i++) {
    const f = falls[i];
    f.t += dt;
    if (f.t >= FELL.dur) land(f);
    else falls[n++] = f;
  }
  falls.length = n;
}
