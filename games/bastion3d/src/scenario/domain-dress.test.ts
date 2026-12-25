// What dresses the domains stands clear of houses, beds and the way in, and bars nobody from anything.
import { describe, expect, test } from 'vitest';
import { DOMAIN_DRESS, MARCH_DRESS } from '../data/domain-dress.ts';
import { DEFAULT_MAP, type MapSize } from '../data/map.ts';
import { DOMAINS, domainAt } from '../world/domain-ground.ts';
import { CELL, cellIdx, gBlock, gWide } from '../world/grid.ts';
import { genMap } from '../world/map-gen.ts';
import { DRESSED } from './domain-dress.ts';
import { gSite, LAYER } from './layer-gen.ts';

const planned = (): number =>
  DOMAINS.reduce((n, d) => n + ((d.march ? MARCH_DRESS : DOMAIN_DRESS)[d.id] ?? []).length, 0);
describe.each(['medium', 'large', 'vast'] as MapSize[])('%s', (size) => {
  test.each([1, 2026, 77])('seed %i', (seed) => {
    genMap({ ...DEFAULT_MAP, size, seed });
    const count = planned();
    expect(DRESSED.length).toBeGreaterThanOrEqual(count * 0.7);
    for (const it of DRESSED) {
      expect(domainAt(it.x, it.z), it.what).toBeDefined();
      if (it.what !== 'lavaarch') expect(gBlock[cellIdx(it.x, it.z)], it.what).toBe(CELL.site);
      expect(gSite[cellIdx(it.x, it.z)]).toBe(0);
    }
    for (const d of DOMAINS)
      for (const k of d.camps) {
        const c = cellIdx(LAYER.camps[k].x, LAYER.camps[k].z);
        expect(gWide[c], `${d.id} camp ${k}`).toBe(1);
      }
  });
});
test('the same map is dressed the same', () => {
  const spec = { ...DEFAULT_MAP, size: 'vast' as const };
  genMap(spec);
  const first = structuredClone(DRESSED);
  genMap(spec);
  expect(DRESSED).toEqual(first);
});
