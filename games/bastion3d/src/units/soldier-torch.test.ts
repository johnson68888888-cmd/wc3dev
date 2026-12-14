// Soldier torches: the nearest-N pick, pools only at night, rows rewritten only when a torch moved, point lights.
import { expect, test, vi } from 'vitest';

vi.mock('../render/render.ts', async () => {
  const T = await import('three/webgpu');
  const { float } = await import('three/tsl');
  return {
    camera: { position: new T.Vector3(0, 30, 0) },
    scene: new T.Scene(),
    stage: { fogLook: { factor: float(0) } },
  };
});

const { TORCH } = await import('../data/torch.ts');
const { lightPoolLook, lightPoolState } = await import('../fire/light-pool.ts');
const { nearestInsert, torchFrame } = await import('./soldier-torch.ts');
const { scene } = await import('../render/render.ts');
const T = await import('three/webgpu');

const bearer = (x: number, z: number, alive = true) => ({ alive, x, z, px: x, pz: z });
const crowd = (n: number) => Array.from({ length: n }, (_, i) => bearer(i + 1, 0));
const lightsOn = (): number =>
  scene.children.filter((o): o is InstanceType<typeof T.PointLight> => o instanceof T.PointLight && o.intensity > 0)
    .length;

test('nearestInsert keeps the nearest `cap` sorted, ties in insertion order', () => {
  const idx = new Int32Array(3);
  const dist = new Float64Array(3);
  let n = 0;
  for (const [i, d] of [
    [0, 9],
    [1, 4],
    [2, 4],
    [3, 16],
    [4, 1],
    [5, 4],
  ] as const)
    n = nearestInsert(idx, dist, n, i, d);
  expect(n).toBe(3);
  expect([...idx]).toEqual([4, 1, 2]);
  expect([...dist]).toEqual([1, 4, 4]);
});

test('by day nothing is pushed', () => {
  torchFrame(crowd(5), 1, 0, 0, 0);
  expect(lightPoolState().torches).toBe(0);
  expect(lightsOn()).toBe(0);
});

test('at night the TORCH.max soldiers nearest the look-at carry pools; the nearest TORCH.lights get lights', () => {
  lightPoolLook(1);
  torchFrame(crowd(TORCH.max + 10), 1, 0, 0, 1);
  expect(lightPoolState().torches).toBe(TORCH.max);
  expect(lightsOn()).toBe(TORCH.lights);
  const lit = scene.children.filter(
    (o): o is InstanceType<typeof T.PointLight> => o instanceof T.PointLight && o.intensity > 0,
  );
  expect(Math.max(...lit.map((L) => L.position.x))).toBe(TORCH.lights);
});

test('dead soldiers and soldiers beyond TORCH.reach carry nothing', () => {
  torchFrame([bearer(1, 0, false), bearer(TORCH.reach + 1, 0), bearer(2, 0)], 1, 0, 0, 1);
  expect(lightPoolState().torches).toBe(1);
  expect(lightsOn()).toBe(1);
});

test('rows are rewritten only when a torch moved or the count changed', () => {
  const mesh = scene.children.find(
    (o): o is InstanceType<typeof T.Mesh> => o instanceof T.Mesh && o.geometry.hasAttribute('aPool'),
  );
  const rows = mesh?.geometry.getAttribute('aPool') as InstanceType<typeof T.BufferAttribute> | undefined;
  if (!rows) throw new Error('no pool mesh');
  const crew = crowd(4);
  torchFrame(crew, 1, 0, 0, 1);
  const v = rows.version;
  torchFrame(crew, 1, 0, 0, 1);
  expect(rows.version).toBe(v);
  crew[2].x += 0.5;
  crew[2].px = crew[2].x;
  torchFrame(crew, 1, 0, 0, 1);
  expect(rows.version).toBeGreaterThan(v);
});

test('back to day clears the pools and lights', () => {
  torchFrame(crowd(5), 1, 0, 0, 1);
  torchFrame(crowd(5), 1, 0, 0, 0);
  expect(lightPoolState().torches).toBe(0);
  expect(lightsOn()).toBe(0);
});
