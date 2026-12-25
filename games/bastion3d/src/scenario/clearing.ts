// Finds open level ground for landmarks and camps on a new map, and remembers what is taken. Never the simulation's
// random streams.
import { rng } from '@wc3dev/core';
import { labelPatches } from '@wc3dev/rts/sim';
import type { MapLayer } from '../data/map-layer.ts';
import { frontReserved } from '../world/front-grid.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gLevel, HALF, MAP, N, NN } from '../world/grid.ts';
import { siteRadius } from './site-ground.ts';

interface Spot {
  x: number;
  z: number;
}
const soft = (c: number): boolean => gBlock[c] === CELL.free || gBlock[c] === CELL.tree;
function fit(c: number, radius: number): boolean {
  if (Math.max(Math.abs(cellX(c)), Math.abs(cellZ(c))) + radius + 2 >= HALF) return false;
  for (let dz = -radius; dz <= radius; dz++)
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dz * dz > radius * radius) continue;
      const j = c + dz * N + dx;
      if (frontReserved(j) || gLevel[j] !== gLevel[c] || !soft(j)) return false;
    }
  return true;
}
/** Farthest a member of a domain may stand from its post, m. */
const REACH = 84;
let ring: readonly (readonly [dx: number, dz: number])[] = [];
/** Whole-metre steps out to REACH, the nearest first. */
function outward(): typeof ring {
  if (ring.length) return ring;
  const all: [number, number][] = [];
  for (let dz = -REACH; dz <= REACH; dz++)
    for (let dx = -REACH; dx <= REACH; dx++) if (dx * dx + dz * dz <= REACH * REACH) all.push([dx, dz]);
  ring = all.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
  return ring;
}
export class Clearing {
  readonly draw = rng(MAP.seed * 37 + 29);
  readonly region = labelPatches(N, (c) => (gBlock[c] === CELL.free ? 0 : -1)).id;
  readonly home = this.region[cellIdx(CAMP.x, CAMP.z)];
  /** The same with the forests felled: a trail is cut to whatever is built in one. */
  readonly land = labelPatches(N, (c) => (soft(c) ? 0 : -1)).id;
  readonly taken: (Spot & { pad: number })[] = [];
  reserve(doc: MapLayer, sites: Spot[], camps: Spot[]): void {
    for (const [k, p] of sites.entries()) this.taken.push({ ...p, pad: siteRadius(doc.sites[k]) });
    for (const p of camps) this.taken.push({ ...p, pad: 8 });
  }
  // Long distances on vast fronts can leave an authored site inside a separate basin.
  isolatedAnchor(c: number): boolean {
    return MAP.size === 'vast' && !this.connects(c);
  }
  connects(c: number): boolean {
    return this.home >= 0 && this.region[c] === this.home;
  }
  private gap(x: number, z: number, pad: number, home: number): number {
    let gap = home - pad;
    for (const p of this.taken) gap = Math.min(gap, Math.hypot(p.x - x, p.z - z) - pad - p.pad);
    return gap;
  }
  /** (x, z) itself, where a plan puts something `pad` metres wide on ground that is all fit for it. */
  exact(x: number, z: number, pad: number): Spot | undefined {
    const c = cellIdx(x, z);
    if (c < 0 || this.land[c] !== this.land[cellIdx(CAMP.x, CAMP.z)] || !fit(c, pad)) return;
    const p = { x: cellX(c), z: cellZ(c) };
    if (this.gap(p.x, p.z, pad, Number.POSITIVE_INFINITY) < 0) return;
    this.taken.push({ ...p, pad });
    return p;
  }
  /** The ground nearest to (x, z) with `pad` metres round it, less where the map has no such room. */
  nearest(x: number, z: number, pad: number): Spot | undefined {
    const base = this.land[cellIdx(CAMP.x, CAMP.z)];
    for (const [dx, dz] of outward()) {
      const c = cellIdx(x + dx, z + dz);
      if (c < 0 || this.land[c] !== base) continue;
      const p = { x: cellX(c), z: cellZ(c) };
      if (this.gap(p.x, p.z, pad, Math.hypot(p.x - CAMP.x, p.z - CAMP.z) - 24) < 0 || !fit(c, pad)) continue;
      this.taken.push({ ...p, pad });
      return p;
    }
    return pad > 7 ? this.nearest(x, z, pad - 2) : undefined;
  }
  find(pad: number, far = 32, other?: Spot): Spot | undefined {
    let best: Spot | undefined;
    let score = -1;
    for (let j = 0; j < 2200; j++) {
      const c = Math.floor(this.draw() * NN);
      if (!this.connects(c)) continue;
      const x = cellX(c);
      const z = cellZ(c);
      const home = Math.hypot(x - CAMP.x, z - CAMP.z);
      if (home < far) continue;
      if (other && Math.hypot(x - other.x, z - other.z) < HALF * 0.9) continue;
      const gap = this.gap(x, z, pad, home);
      if (gap < 2 || gap <= score || !fit(c, pad)) continue;
      best = { x, z };
      score = gap;
      if (gap > Math.max(12, N * 0.085)) break;
    }
    if (best) this.taken.push({ ...best, pad });
    return best;
  }
}
