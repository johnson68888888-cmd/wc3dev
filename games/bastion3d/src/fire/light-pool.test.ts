// Ground light pools: every lit flame (building braziers and burning buildings) gets one pool row; the pools are
// dark by day and glow at night; multiplicative-additive blending preserves shadows and rows stay within caps.
import { expect, test, vi } from 'vitest';

vi.mock('@wc3dev/render', async (orig) => ({ ...(await orig<typeof import('@wc3dev/render')>()), jet: () => {} }));
vi.mock('../render/gltf.ts', () => ({ modelFiles: {} }));
vi.mock('../render/render.ts', async () => {
  const T = await import('three/webgpu');
  const { float } = await import('three/tsl');
  return {
    camera: { position: new T.Vector3(0, 30, 0) },
    scene: new T.Scene(),
    stage: { fogLook: { factor: float(0) } },
  };
});
vi.mock('../render/materials.ts', async () => {
  const T = await import('three/webgpu');
  const mat = new T.MeshBasicNodeMaterial();
  return { M: new Proxy({}, { get: () => mat }) };
});
vi.mock('../buildings/building-models.ts', async (orig) => {
  const T = await import('three/webgpu');
  const part = { geo: new T.BoxGeometry(), mat: new T.MeshBasicNodeMaterial() };
  const m = await orig<typeof import('../buildings/building-models.ts')>();
  return { ...m, modelParts: () => [part] };
});
vi.mock('../fx/particles.ts', () => ({ FX: { embers: {} }, R: () => 0.5, fxDust: () => {}, fxSparks: () => {} }));
vi.mock('../weather/night-view.ts', () => ({ nightLook: () => 1 }));
vi.mock('../render/in-view.ts', () => ({ inView: () => false }));
vi.mock('../buildings/site-view.ts', () => ({
  fortSite: () => false,
  siteTake: () => ({}),
  siteGive: () => {},
  siteSet: () => {},
  siteFrame: () => {},
}));
vi.mock('../world/site.ts', () => ({ siteUpdate: () => {}, terrUpdate: () => {} }));

const { BLD, placeBuilding } = await import('../buildings/buildings.ts');
const { bView } = await import('../buildings/building-view.ts');
const { BLD_RULES } = await import('../data/building-rules.ts');
const { stepFlames } = await import('./flames.ts');
const { lightPoolLook, lightPoolState } = await import('./light-pool.ts');
const { freeNearFp, freshGame } = await import('../dev/test-fixtures.ts');
const { LIGHT_POOL } = await import('../data/light-pool.ts');
const { scene } = await import('../render/render.ts');
const T = await import('three/webgpu');

test('one pool per lit flame: cc x2, brazier and a burning house; the altar, tower and an intact house none', () => {
  freshGame(true);
  expect(BLD.filter((b) => b.alive).map((b) => b.def.key)).toEqual(['cc']);
  const keys = ['altar', 'tower', 'brazier', 'house', 'house'] as const;
  const [, , , burning] = keys.map((k, i) =>
    placeBuilding(k, ...freeNearFp(k, 30 * Math.cos(i * 1.2), 30 * Math.sin(i * 1.2)), true),
  );
  burning.hp = burning.mhp * BLD_RULES.ignite * 0.5;
  bView(1 / 60);
  stepFlames();
  expect(lightPoolState().count).toBe(2 + 1 + 1);
});

test('the pools are dark by day and glow at night', () => {
  lightPoolLook(0);
  expect(lightPoolState().light).toBe(0);
  lightPoolLook(1);
  expect(lightPoolState().light).toBeGreaterThan(0);
});

test('pools multiply scene colour (DstColorFactor), unfogged, rows within the LIGHT_POOL caps', () => {
  const mesh = scene.children.find(
    (o): o is InstanceType<typeof T.Mesh> => o instanceof T.Mesh && o.geometry.hasAttribute('aPool'),
  );
  const rows = mesh?.geometry.getAttribute('aPool');
  if (!mesh || !rows) throw new Error('no pool mesh');
  const m = mesh.material as InstanceType<typeof T.MeshBasicNodeMaterial>;
  expect([m.blending, m.blendSrc, m.blendDst]).toEqual([T.CustomBlending, T.DstColorFactor, T.OneFactor]);
  expect(m.fog).toBe(false);
  const n = lightPoolState().count;
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    expect(rows.getZ(i)).toBeLessThanOrEqual(LIGHT_POOL.maxR);
    expect(rows.getW(i)).toBeLessThanOrEqual(LIGHT_POOL.maxStrength);
    expect(rows.getW(i)).toBeGreaterThan(0);
  }
});
