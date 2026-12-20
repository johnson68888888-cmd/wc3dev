// Vitest: the incremental site texture update equals a from-scratch recompute and only blurs the changed rect.
import { rng } from '@wc3dev/core';
import { beforeAll, expect, test } from 'vitest';
import type { Building } from '../buildings/buildings.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { CELL, gBlock, HALF, N } from './grid.ts';
import { genMap } from './map-gen.ts';
import { siteMap, siteStats, siteTex, siteUpdate } from './site.ts';

const KEYS: BuildingKey[] = ['wall', 'wall', 'wall', 'house', 'tower', 'barracks', 'cc'];
const blds: Building[] = [];
const texels = (): Uint8Array => (siteTex.image.data as Uint8Array).slice();

function footprint(b: Building): number[] {
  const w = b.def.w;
  const ix0 = Math.floor(b.x + HALF - w / 2);
  const iz0 = Math.floor(b.z + HALF - w / 2);
  const cells: number[] = [];
  for (let z = iz0; z < iz0 + w; z++) for (let x = ix0; x < ix0 + w; x++) cells.push(z * N + x);
  return cells;
}

/** Places a fake building of `key` on free cells near cell (ix, iz); null when blocked or off the map. */
function place(key: BuildingKey, ix: number, iz: number): Building | null {
  const def = BDEF[key];
  const b = { id: blds.length, def, x: ix - HALF + def.w / 2, z: iz - HALF + def.w / 2, alive: true } as Building;
  b.cells = footprint(b);
  if (ix < 0 || iz < 0 || ix + def.w > N || iz + def.w > N) return null;
  if (b.cells.some((c) => gBlock[c] !== CELL.free)) return null;
  for (const c of b.cells) gBlock[c] = CELL.building;
  blds.push(b);
  return b;
}
function remove(b: Building): void {
  b.alive = false;
  for (const c of b.cells) gBlock[c] = CELL.free;
}

beforeAll(() => {
  genMap({ ...DEFAULT_MAP, size: 'small' });
  siteMap();
  siteUpdate(blds);
});

test('incremental update matches a full recompute over 300 random place / remove steps', () => {
  const r = rng(155);
  for (let step = 0; step < 300; step++) {
    const alive = blds.filter((b) => b.alive);
    if (alive.length > 0 && r() < 0.4) remove(alive[Math.floor(r() * alive.length)]);
    else place(KEYS[Math.floor(r() * KEYS.length)], Math.floor(r() * N), Math.floor(r() * N));
    siteUpdate(blds);
    if (step % 10 !== 9) continue;
    const inc = texels();
    siteMap();
    siteUpdate(blds);
    expect(Buffer.compare(texels(), inc), `site texture at step ${step}`).toBe(0);
  }
  expect(blds.length).toBeGreaterThan(50);
});

test('one wall edit blurs under 10% of the map', () => {
  siteMap();
  siteUpdate(blds);
  const b = place('wall', N / 2, N / 2) ?? place('wall', N / 2 + 7, N / 2 + 3);
  expect(b).not.toBeNull();
  siteUpdate(blds);
  expect(siteStats.cells).toBeGreaterThan(0);
  expect(siteStats.cells).toBeLessThan(0.1 * N * N);
  remove(b as Building);
  siteUpdate(blds);
  expect(siteStats.cells).toBeLessThan(0.1 * N * N);
});
