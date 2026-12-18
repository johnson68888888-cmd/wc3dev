// Keep scenario rewards independent of named visuals, including the lab's control targets.
import { expect, test } from 'vitest';
import type { MapLayer } from '../data/map-layer.ts';
import { FROST_CITADEL, HARBOR_BASTION } from '../data/map-layers-a.ts';
import { EXHIBITS } from '../data/model-lab.ts';

test('only fire shrines and wreck caches opt into the preset-specific models', () => {
  const sites: MapLayer['sites'] = [...FROST_CITADEL.sites, ...HARBOR_BASTION.sites];
  const fires = sites.filter((s) => s.appearance === 'campfire');
  const ships = sites.filter((s) => s.appearance === 'wreck');
  expect(fires.map((s) => s.id)).toEqual(['fire_nw', 'fire_sw', 'fire_se']);
  expect(fires.every((s) => s.kind === 'shrine')).toBe(true);
  expect(ships.map((s) => s.id)).toEqual(['wreck_n', 'wreck_s']);
  expect(ships.every((s) => s.kind === 'cache' && s.loot)).toBe(true);
  expect(ships[1].guard).toBe('reef');
});
test('lab ownership toggles identify each appearance separately, and all four awakened heroes are present', () => {
  const sites = EXHIBITS.flatMap((a) => ('site' in a ? [`${a.site}-${a.appearance ?? 'default'}`] : []));
  expect(new Set(sites).size).toBe(sites.length);
  expect(sites).toEqual(expect.arrayContaining(['shrine-default', 'shrine-campfire', 'cache-default', 'cache-wreck']));
  const units = EXHIBITS.flatMap((a) => ('unit' in a ? [a.unit] : []));
  expect(units).toEqual(expect.arrayContaining(['hero', 'iron', 'lichking', 'blademaster']));
});
