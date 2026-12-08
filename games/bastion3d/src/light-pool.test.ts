// Ground light pools: every lit flame (building braziers and burning buildings) gets one pool row; the pools are
// dark by day and glow at night.
import { expect, test, vi } from 'vitest';

vi.mock('@wc3dev/render', async (orig) => ({ ...(await orig<typeof import('@wc3dev/render')>()), jet: () => {} }));
vi.mock('./render.ts', async () => {
  const T = await import('three/webgpu');
  return { camera: { position: new T.Vector3(0, 30, 0) }, scene: new T.Scene() };
});
vi.mock('./materials.ts', async () => {
  const T = await import('three/webgpu');
  const mat = new T.MeshBasicNodeMaterial();
  return { M: new Proxy({}, { get: () => mat }) };
});
vi.mock('./building-models.ts', async (orig) => {
  const T = await import('three/webgpu');
  const part = { geo: new T.BoxGeometry(), mat: new T.MeshBasicNodeMaterial() };
  const m = await orig<typeof import('./building-models.ts')>();
  return { ...m, modelParts: () => [part] };
});
vi.mock('./particles.ts', () => ({ FX: { embers: {} }, R: () => 0.5, fxDust: () => {}, fxSparks: () => {} }));
vi.mock('./heat-haze.ts', () => ({ hazeNear: () => false, hazePush: () => {}, hazeEnd: () => {} }));
vi.mock('./in-view.ts', () => ({ inView: () => false }));
vi.mock('./site-view.ts', () => ({ siteTake: () => ({}), siteGive: () => {}, siteSet: () => {}, siteFrame: () => {} }));
vi.mock('./site.ts', () => ({ siteUpdate: () => {}, terrUpdate: () => {} }));

const { BLD, placeBuilding } = await import('./buildings.ts');
const { bView } = await import('./building-view.ts');
const { BLD_RULES } = await import('./data/building-rules.ts');
const { stepFlames } = await import('./flames.ts');
const { lightPoolLook, lightPoolState } = await import('./light-pool.ts');
const { freeNearFp, freshGame } = await import('./test-fixtures.ts');

test('one pool per lit flame: cc x2, altar, tower, brazier and a burning house; an intact house none', () => {
  freshGame(true);
  expect(BLD.filter((b) => b.alive).map((b) => b.def.key)).toEqual(['cc']);
  const keys = ['altar', 'tower', 'brazier', 'house', 'house'] as const;
  const [, , , burning] = keys.map((k, i) =>
    placeBuilding(k, ...freeNearFp(k, 30 * Math.cos(i * 1.2), 30 * Math.sin(i * 1.2)), true),
  );
  burning.hp = burning.mhp * BLD_RULES.ignite * 0.5;
  bView(1 / 60);
  stepFlames();
  expect(lightPoolState().count).toBe(2 + 1 + 1 + 1 + 1);
});

test('the pools are dark by day and glow at night', () => {
  lightPoolLook(0);
  expect(lightPoolState().light).toBe(0);
  lightPoolLook(1);
  expect(lightPoolState().light).toBeGreaterThan(0);
});
