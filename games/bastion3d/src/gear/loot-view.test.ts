// Ground loot view: rows are written and uploaded only when the drops, the hover, the loot filter or Alt
// change.
import { expect, test, vi } from 'vitest';
import type { Drop } from '../sim/game-state.ts';

const calls = vi.hoisted(() => ({ setInstance: 0, alt: false }));
vi.mock('@wc3dev/render', async (orig) => {
  const m = await orig<typeof import('@wc3dev/render')>();
  return {
    ...m,
    setInstance: (...a: Parameters<typeof m.setInstance>): void => {
      calls.setInstance++;
      m.setInstance(...a);
    },
  };
});
vi.mock('../render/gltf.ts', () => ({ modelFiles: {} }));
vi.mock('../render/render.ts', async () => ({ scene: new (await import('three/webgpu')).Scene() }));
vi.mock('../world/heights.ts', () => ({ groundY: () => 0 }));
vi.mock('../fx/particles.ts', () => ({ fxEmbers: () => {} }));
vi.mock('../render/camera.ts', () => ({ input: { held: () => calls.alt } }));

const { QUALITY } = await import('../data/quality.ts');
const { LOOT_VIEW } = await import('../data/view.ts');
const { G } = await import('../sim/game-state.ts');
const { LOOT_SHOW, lootView } = await import('./loot-view.ts');
const { PREFS } = await import('../app/prefs.ts');
const { scene } = await import('../render/render.ts');

const DROPS = 200;
const gemMesh = (): InstanceType<typeof import('three/webgpu').InstancedMesh> =>
  scene.children[1] as InstanceType<typeof import('three/webgpu').InstancedMesh>;
const drop = (id: number): Drop =>
  ({ id, x: id * 2, z: -id, t: 0, lock: false, gear: { q: id % QUALITY.length, set: false } }) as unknown as Drop;

function frames(n: number): number {
  const before = calls.setInstance;
  for (let i = 0; i < n; i++) lootView();
  return calls.setInstance - before;
}

test('an unchanged frame writes no rows and no upload; a change writes them again', () => {
  G.loot.drops = Array.from({ length: DROPS }, (_, i) => drop(i + 1));
  LOOT_SHOW.hover = -1;
  expect(frames(1)).toBeGreaterThan(0);
  const gems = gemMesh();
  expect(gems.count).toBe(LOOT_VIEW.max);
  const version = gems.instanceMatrix.version;
  expect(frames(5)).toBe(0);
  expect(gems.instanceMatrix.version).toBe(version);

  LOOT_SHOW.hover = 3;
  expect(frames(1)).toBeGreaterThan(0);
  expect(frames(2)).toBe(0);

  const d = G.loot.drops[0] as Drop;
  d.x += 1; // an item flying to the hero
  expect(frames(1)).toBeGreaterThan(0);
  expect(frames(2)).toBe(0);

  G.loot.drops.splice(5, 1);
  expect(frames(1)).toBeGreaterThan(0);
  G.loot.drops.push(drop(999));
  expect(frames(1)).toBeGreaterThan(0);

  const min = PREFS.lootMin;
  PREFS.lootMin = QUALITY.length - 1;
  expect(frames(1)).toBeGreaterThan(0);
  calls.alt = true; // holding Alt shows what the filter hides
  expect(frames(1)).toBeGreaterThan(0);
  expect(frames(1)).toBe(0);
  calls.alt = false;
  PREFS.lootMin = min;
});

test('a floor full of drops still shows every rune (runes have their own rows)', () => {
  G.loot.drops = Array.from({ length: DROPS }, (_, i) => drop(i + 1));
  G.runes = [
    { id: 1, kind: 'haste', x: 1, z: 1 },
    { id: 2, kind: 'haste', x: 3, z: 3 },
  ] as typeof G.runes;
  frames(1);
  expect(gemMesh().count).toBe(LOOT_VIEW.max + 2);
  G.runes = [];
});
