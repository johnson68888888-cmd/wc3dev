// Puts down what dresses each domain by its plan (data/domain-dress.ts): solid ground for all that walk. What finds no
// clear, level place by the plan is left out. No three / DOM; no randomness.
import { DOMAIN_DRESS, DRESS_ROOM, DRESSING, type DressId, type DressPost, MARCH_DRESS } from '../data/domain-dress.ts';
import { DOMAINS, type DomainSpot, domainAt } from '../world/domain-ground.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, gLevel } from '../world/grid.ts';
import { gateOf } from './domain-fill.ts';
import { quarterTurn } from './site-ground.ts';

interface Spot {
  x: number;
  z: number;
}
export interface Dressed extends Spot {
  readonly what: DressId;
  /** Yaw, radians. */
  readonly turn: number;
  readonly size: number;
}
/** What stands on the map there is. */
export const DRESSED: Dressed[] = [];

const near = Array.from({ length: 2 * DRESS_ROOM.stray + 1 }, (_, k) => k - DRESS_ROOM.stray);
/** Whole metres round a post, the nearest first. */
const STEPS = near
  .flatMap((dx) => near.map((dz) => [dx, dz] as const))
  .sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
/** Cells under a disc of `r` metres. */
function under(x: number, z: number, r: number, visit: (c: number) => void): void {
  const n = Math.ceil(r);
  for (let dz = -n; dz <= n; dz++)
    for (let dx = -n; dx <= n; dx++) {
      const c = cellIdx(x + dx, z + dz);
      if (c < 0) visit(c);
      else if ((cellX(c) - x) ** 2 + (cellZ(c) - z) ** 2 <= r * r) visit(c);
    }
}
function feetOf({ what, x, z, turn, size }: Dressed): (Spot & { r: number })[] {
  const def = DRESSING[what];
  const r = def.foot * size;
  if (!('feet' in def)) return [{ x, z, r }];
  const [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size];
  return def.feet.map(([dx, dz]) => ({ x: x + dx * cos + dz * sin, z: z - dx * sin + dz * cos, r }));
}
/** Open level ground, off every house's walls and nobody's bed. */
function fits(it: Dressed, houses: Uint8Array, beds: readonly Spot[]): boolean {
  const lv = gLevel[cellIdx(it.x, it.z)];
  return feetOf(it).every((f) => {
    let good = beds.every((b) => Math.hypot(b.x - f.x, b.z - f.z) > f.r + DRESS_ROOM.bed);
    under(f.x, f.z, f.r + DRESS_ROOM.house, (c) => {
      if (c < 0 || gBlock[c] !== CELL.free || gLevel[c] !== lv || houses[c]) good = false;
    });
    return good;
  });
}
/** Where it stands: on a cell's middle, at its post or a few steps from it. */
function settle(it: Dressed, houses: Uint8Array, beds: readonly Spot[]): Dressed | undefined {
  for (const [dx, dz] of STEPS) {
    const c = cellIdx(it.x + dx, it.z + dz);
    const at = { ...it, x: cellX(c), z: cellZ(c) };
    if (c >= 0 && domainAt(at.x, at.z) && fits(at, houses, beds)) return at;
  }
  return undefined;
}
function posts(d: DomainSpot): readonly DressPost[] {
  return (d.march ? MARCH_DRESS : DOMAIN_DRESS)[d.id] ?? [];
}
/** After the borders are drawn, the landmarks have their ground (`houses`) and the woods are cut. */
export function dressDomains(houses: Uint8Array, beds: readonly Spot[]): void {
  DRESSED.length = 0;
  for (const d of DOMAINS) {
    const gate = gateOf(d);
    for (const [what, across, ahead, turn, size = 1] of posts(d)) {
      const [dx, dz] = quarterTurn(across, ahead, gate);
      const yaw = (turn * Math.PI) / 180 + (gate * Math.PI) / 2;
      const it = settle({ what, x: d.x + dx, z: d.z + dz, turn: yaw, size }, houses, beds);
      if (!it) continue;
      DRESSED.push(it);
      for (const f of feetOf(it))
        under(f.x, f.z, f.r, (c) => {
          gBlock[c] = CELL.site;
        });
    }
  }
}
