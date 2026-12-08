// View leftovers (rubble heaps, footprints) are dropped by their reset, which forestBuild calls on a new map / load.
import { expect, test, vi } from 'vitest';

vi.mock('./render.ts', async () => {
  const T = await import('three/webgpu');
  return { camera: { position: new T.Vector3(0, 30, 0) }, scene: new T.Scene() };
});
vi.mock('./fx.ts', () => ({ onFxStep: () => {} }));
vi.mock('./particles.ts', () => ({ R: () => 0.5 }));
vi.mock('./materials.ts', async () => {
  const T = await import('three/webgpu');
  return { M: { rock: new T.MeshBasicMaterial() } };
});
vi.mock('./bake.ts', async () => {
  const T = await import('three/webgpu');
  return { TX: { blood: { alb: new T.Texture() } } };
});
vi.mock('./heights.ts', () => ({ groundY: () => 0 }));

const T = await import('three/webgpu');
const { scene } = await import('./render.ts');
const { fxRubble, rubbleViewReset } = await import('./rubble-view.ts');
const { bloodReset, fxDecal } = await import('./blood-view.ts');
const { footprintReset, stampPrint } = await import('./footprint-view.ts');

const meshes = (): InstanceType<typeof T.InstancedMesh>[] =>
  scene.children.filter((o): o is InstanceType<typeof T.InstancedMesh> => o instanceof T.InstancedMesh);
const rubble = (): InstanceType<typeof T.InstancedMesh> => meshes().find((m) => m.castShadow) as never;
const byOffset = (f: number): InstanceType<typeof T.InstancedMesh> =>
  meshes().find(
    (m) => !m.castShadow && (m.material as { polygonOffsetFactor?: number }).polygonOffsetFactor === f,
  ) as never;
const prints = (): InstanceType<typeof T.InstancedMesh> => byOffset(-3);
const blood = (): InstanceType<typeof T.InstancedMesh> => byOffset(-2);

test('rubbleViewReset drops every heap', () => {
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
  expect(prints().visible).toBe(true);
  expect(prints().count).toBe(2);
  footprintReset();
  expect(prints().visible).toBe(false);
  expect(prints().count).toBe(0);
  stampPrint(5, 5, 0, false);
  expect(prints().count).toBe(1);
});

test('bloodReset hides the pools and restarts the ring at slot 0', () => {
  fxDecal(1, 1, 2);
  fxDecal(2, 2, 2);
  expect(blood().visible).toBe(true);
  expect(blood().count).toBe(2);
  bloodReset();
  expect(blood().visible).toBe(false);
  expect(blood().count).toBe(0);
  fxDecal(5, 5, 2);
  expect(blood().count).toBe(1);
});
