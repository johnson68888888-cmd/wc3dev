// Real Kit recipes, instancing and construction transitions, with the GPU texture bake and scene stubbed.
import { triCount } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { HORDE_ART, HORDE_KEYS, TISSUE } from '../data/horde-art.ts';
import { HORDE_TABLE } from '../data/horde-buildings.ts';
import { bDestroy, constructStep, placeBuilding } from './buildings.ts';
import { cocoonScale, POLES } from './site-logic.ts';

const mist = vi.hoisted(() => vi.fn());
vi.mock('@wc3dev/render', async (orig) => ({ ...(await orig<typeof import('@wc3dev/render')>()), jet: mist }));
vi.mock('../render/render.ts', async () => ({
  scene: new (await import('three/webgpu')).Scene(),
  stage: { fogLook: { factor: (await import('three/tsl')).float(0) } },
}));
vi.mock('../render/bake.ts', async () => {
  const T = await import('three/webgpu');
  return {
    SURF_NAMES: ['rock', 'timber', 'bark', 'planks', 'bricks', 'plaster', 'thatch', 'shingles', 'cloth'],
    SURF: { alb: new T.DataArrayTexture(), nrm: new T.DataArrayTexture() },
  };
});
vi.mock('../fx/particles.ts', () => ({ FX: { spores: {} }, R: () => 0.5, fxDust: () => {} }));
vi.mock('../weather/night-view.ts', () => ({ nightLook: () => 0 }));
vi.mock('../render/in-view.ts', () => ({ inView: () => true }));
vi.mock('../world/site.ts', () => ({ siteUpdate: () => {}, terrUpdate: () => {} }));

const { modelParts } = await import('./building-models.ts');
const { bView, bldView } = await import('./building-view.ts');
const { findSpot, freshGame, freeNearFp } = await import('../dev/test-fixtures.ts');
const { LAYER_ATTR } = await import('../render/tri-mat.ts');

// Per copy per pass, including both the cocoon and the finished geometry.
const MAX_TRIANGLES = 15000;
test.each(HORDE_KEYS)('%s fits its footprint, height and triangle budget in a single opaque animated part', (key) => {
  const { w, h } = HORDE_TABLE[key];
  const parts = modelParts(key);
  expect(parts).toHaveLength(1);
  const { geo, mat } = parts[0];
  expect(mat.transparent).toBe(false);
  expect((mat as THREE.MeshStandardNodeMaterial).positionNode).toBeTruthy();
  expect(triCount(geo)).toBeLessThan(MAX_TRIANGLES);
  const shell = new THREE.Box3();
  const body = new THREE.Box3();
  const names = Object.keys(TISSUE);
  const layers = geo.getAttribute(LAYER_ATTR);
  const pos = geo.getAttribute('position');
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const skin = names[layers.getX(i)];
    const box = skin === 'membrane' || skin === 'cord' ? shell : body;
    box.expandByPoint(p.fromBufferAttribute(pos, i));
  }
  for (const box of [shell, body]) {
    expect(Math.max(-box.min.x, -box.min.z, box.max.x, box.max.z)).toBeLessThanOrEqual(w / 2);
    expect(box.min.y).toBeGreaterThan(-0.1);
    expect(box.min.y).toBeLessThanOrEqual(0.01);
    expect(box.max.y).toBeLessThanOrEqual(h);
  }
  expect(body.max.y).toBeGreaterThan(h * 0.97);
  expect(shell.max.y).toBeCloseTo(h * HORDE_ART.cocoonHeight);
  expect(body.max.x - body.min.x).toBeGreaterThan(w * 0.85);
  if (key === 'spike') expect(body.max.y).toBeCloseTo(HORDE_TABLE.spike.h);
});

test('four distinct meshes share one material and only the pool has bubbles', () => {
  const parts = HORDE_KEYS.map((k) => modelParts(k)[0]);
  expect(new Set(parts.map((p) => p.mat)).size).toBe(1);
  expect(new Set(parts.map((p) => triCount(p.geo))).size).toBe(HORDE_KEYS.length);
  const bubble = Object.keys(TISSUE).indexOf('bubble');
  expect(HORDE_KEYS.filter((k) => modelParts(k)[0].geo.getAttribute(LAYER_ATTR).array.includes(bubble))).toEqual([
    'pool',
  ]);
});

test('player sites keep scaffolds', () => {
  freshGame(true);
  const b = placeBuilding('house', ...findSpot('house'));
  bView(0);
  expect(bldView(b)?.site?.poles).toHaveLength(POLES);
  expect(bldView(b)?.growing).toBe(false);
});

test('a layout change during collapse keeps the first timer and releases only expired slots', () => {
  freshGame(true);
  const a = placeBuilding('nest', ...freeNearFp('nest', 15, 5), true);
  const b = placeBuilding('nest', ...freeNearFp('nest', 15, -5));
  a.seen = b.seen = true;
  bView(0);
  const dt = HORDE_ART.collapse / 2;
  bDestroy(a);
  bView(dt);
  bDestroy(b);
  bView(dt);
  expect(bldView(a)).toBeUndefined();
  expect(bldView(b)?.group.scale.y).toBeCloseTo(HORDE_ART.bud / 2);
  bView(dt);
  expect(bldView(b)).toBeUndefined();
});

test.each(HORDE_KEYS)('%s grows in one slot, vents only as an adult nest and collapses before removal', (key) => {
  freshGame(true);
  const b = placeBuilding(key, ...freeNearFp(key, 15, 5));
  b.seen = true;
  mist.mockClear();
  bView(1);
  const v = bldView(b);
  if (!v) throw new Error('missing building');
  const slot = v.slot;
  expect(v.site).toBeNull();
  expect(v.growing).toBe(true);
  expect(v.group.scale.y).toBe(HORDE_ART.bud);
  constructStep(b, b.def.bt / 2);
  bView(1);
  expect(v.group.scale.y).toBe(cocoonScale(0.5));
  expect(v.group.scale.y).toBeGreaterThan(HORDE_ART.bud);
  expect(mist).not.toHaveBeenCalled();
  constructStep(b, b.def.bt / 2);
  bView(1);
  expect(v.growing).toBe(false);
  expect(v.slot).toBe(slot);
  expect(v.group.scale.y).toBe(1);
  expect(mist).toHaveBeenCalledTimes(b.def.lair ? 1 : 0);
  bDestroy(b);
  bView(HORDE_ART.collapse / 2);
  expect(bldView(b)?.group.scale.y).toBeLessThan(1);
  bView(HORDE_ART.collapse);
  expect(bldView(b)).toBeUndefined();
});
