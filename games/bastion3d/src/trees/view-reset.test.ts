// View leftovers (rubble heaps, footprints) are dropped by their reset, which forestBuild calls on a new map / load.
import { expect, test, vi } from 'vitest';

vi.mock('../render/render.ts', async () => {
  const T = await import('three/webgpu');
  return { camera: { position: new T.Vector3(0, 30, 0) }, scene: new T.Scene() };
});
vi.mock('../fx/fx.ts', () => ({ onFxStep: () => {} }));
vi.mock('../fx/particles.ts', () => {
  const DISC = { x: 0, z: 0 };
  return { R: () => 0.5, DISC, randDisc: (x: number, z: number) => Object.assign(DISC, { x, z }) };
});
vi.mock('../render/materials.ts', async () => {
  const T = await import('three/webgpu');
  return { M: { rock: new T.MeshBasicMaterial() } };
});
vi.mock('../render/bake.ts', async () => {
  const T = await import('three/webgpu');
  return { TX: { blood: { alb: new T.Texture() } } };
});
vi.mock('../world/heights.ts', () => ({ groundY: () => 0 }));

const T = await import('three/webgpu');
const { scene } = await import('../render/render.ts');
const { G } = await import('../sim/game-state.ts');
const { fxRubble, rubbleViewReset } = await import('../buildings/rubble-view.ts');
const { bloodReset, fxDecal } = await import('../fx/blood-view.ts');
const { footprintReset, stampPrint } = await import('../units/footprint-view.ts');

const meshes = (): InstanceType<typeof T.InstancedMesh>[] =>
  scene.children.filter((o): o is InstanceType<typeof T.InstancedMesh> => o instanceof T.InstancedMesh);
const rubble = (): InstanceType<typeof T.InstancedMesh> => meshes().find((m) => m.castShadow) as never;
const { DECALS } = await import('../fx/decal-ring.ts');
/** Birth times of the first `n` slots of a decal kind (-999 = empty). */
const born = (kind: 'blood' | 'footprint', n: number): number[] =>
  Array.from((DECALS.born.array as Float32Array).subarray(DECALS.base[kind], DECALS.base[kind] + n));

test('rubbleViewReset drops every heap', () => {
  G.rules = { ...G.rules, rubble: 'normal' };
  fxRubble(3, 4, 6);
  expect(rubble().count).toBeGreaterThan(0);
  expect(rubble().visible).toBe(true);
  rubbleViewReset();
  expect(rubble().count).toBe(0);
  expect(rubble().visible).toBe(false);
  fxRubble(1, 1, 2);
  expect(rubble().count).toBeGreaterThan(0);
});

test('footprintReset hides the prints and restarts the ring', () => {
  stampPrint(1, 2, 0, false);
  stampPrint(1, 3, 0, true);
  expect(DECALS.mesh.visible).toBe(true);
  expect(born('footprint', 3).map((t) => t > -999)).toEqual([true, true, false]);
  footprintReset();
  expect(DECALS.mesh.visible).toBe(false);
  expect(DECALS.mesh.count).toBe(0);
  expect(born('footprint', 2)).toEqual([-999, -999]);
  stampPrint(5, 5, 0, false);
  expect(born('footprint', 2).map((t) => t > -999)).toEqual([true, false]);
  footprintReset();
});

test('bloodReset hides the pools and restarts the ring at slot 0', () => {
  fxDecal(1, 1, 2);
  fxDecal(2, 2, 2);
  expect(DECALS.mesh.visible).toBe(true);
  expect(born('blood', 3).map((t) => t > -999)).toEqual([true, true, false]);
  bloodReset();
  expect(DECALS.mesh.visible).toBe(false);
  expect(DECALS.mesh.count).toBe(0);
  expect(born('blood', 2)).toEqual([-999, -999]);
  fxDecal(5, 5, 2);
  expect(born('blood', 2).map((t) => t > -999)).toEqual([true, false]);
});
