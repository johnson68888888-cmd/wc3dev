// Building and wall views redraw only what changed: a hit wall rewrites its own instance, idle buildings nothing.
import { afterAll, beforeAll, expect, test, vi } from 'vitest';

const calls = vi.hoisted(() => ({ setInstance: 0 }));
vi.mock('@wc3dev/render', async (orig) => {
  const m = await orig<typeof import('@wc3dev/render')>();
  return {
    ...m,
    jet: (): void => {},
    setInstance: (...a: Parameters<typeof m.setInstance>): void => {
      calls.setInstance++;
      m.setInstance(...a);
    },
  };
});
vi.mock('../render/gltf.ts', () => ({ modelFiles: {} }));
vi.mock('../render/render.ts', async () => ({
  scene: new (await import('three/webgpu')).Scene(),
  stage: { fogLook: { factor: (await import('three/tsl')).float(0) } },
}));
vi.mock('../render/materials.ts', async () => {
  const T = await import('three/webgpu');
  const mat = new T.MeshBasicNodeMaterial();
  return { M: new Proxy({}, { get: () => mat }) };
});
vi.mock('./building-models.ts', async () => {
  const T = await import('three/webgpu');
  const part = { geo: new T.BoxGeometry(), mat: new T.MeshBasicNodeMaterial() };
  return { FLAME_MOUNTS: {}, MODEL_KEYS: ['cc', 'house', 'ballista', 'ballistaTop'], modelParts: () => [part] };
});
vi.mock('../fx/particles.ts', () => ({ FX: {}, R: () => 0.999, fxDust: () => {}, fxSparks: () => {} }));
vi.mock('../weather/night-view.ts', () => ({ nightLook: () => 0 }));
vi.mock('../render/in-view.ts', () => ({ inView: () => false }));
vi.mock('./site-view.ts', () => ({
  fortSite: () => false,
  siteTake: () => ({}),
  siteGive: () => {},
  siteSet: () => {},
  siteFrame: () => {},
}));
vi.mock('../world/site.ts', () => ({ siteUpdate: () => {}, terrUpdate: () => {} }));

const THREE = await import('three/webgpu');
const { ModelInstances } = await import('@wc3dev/render');
const { bDamage, BLD, placeBuilding } = await import('./buildings.ts');
const { bldView, bView } = await import('./building-view.ts');
const { BLD_RULES } = await import('../data/building-rules.ts');
const { BUILDING_FX } = await import('../data/view.ts');
const { G } = await import('../sim/game-state.ts');
const grid = await import('../world/grid.ts'); // live bindings: the map is allocated later
const { cornerHeights } = await import('../world/heights.ts');
const { freeNearFp, freshGame } = await import('../dev/test-fixtures.ts');
const { wallMeshes } = await import('./wall-models.ts');

const WALLS = 1500;
const HOUSES = 60;
const HITS = 5;
const FRAMES = 4;
const modelSets = vi.spyOn(ModelInstances.prototype, 'set');
const boundsCalc = vi.spyOn(THREE.InstancedMesh.prototype, 'computeBoundingSphere');
const walls = (): (typeof BLD)[number][] => BLD.filter((b) => b.alive && b.def.wall);
const houses = (): (typeof BLD)[number][] => BLD.filter((b) => b.alive && b.def.key === 'house');

beforeAll(() => {
  freshGame(true);
  for (let k = 0; k < HOUSES; k++) {
    const a = (k / HOUSES) * Math.PI * 2;
    placeBuilding('house', ...freeNearFp('house', Math.cos(a) * 30, Math.sin(a) * 30), true);
  }
  for (let c = 0, n = 0; c < grid.NN && n < WALLS; c += 3) {
    if (grid.gBlock[c] !== grid.CELL.free) continue;
    placeBuilding('wall', grid.cellX(c), grid.cellZ(c), true);
    n++;
  }
  bView(0);
});
afterAll(() => {
  modelSets.mockRestore();
  boundsCalc.mockRestore();
});

/** Per frame: hit HITS walls (one round of the siege), draw; setInstance and model set calls per frame. */
function siegeFrames(): { wall: number[]; model: number[] } {
  const ws = walls();
  const out = { wall: [] as number[], model: [] as number[] };
  for (let f = 0; f < FRAMES; f++) {
    calls.setInstance = 0;
    modelSets.mockClear();
    for (let k = 0; k < HITS; k++) bDamage(ws[(f * HITS + k) * 7], 1, 'normal');
    bView(1 / 60);
    out.wall.push(calls.setInstance);
    out.model.push(modelSets.mock.calls.length);
  }
  return out;
}

test('the setup has the walls and idle buildings the budget is about', () => {
  expect(walls().length).toBe(WALLS);
  expect(houses().length).toBe(HOUSES);
  expect(wallMeshes.wall.count).toBe(WALLS);
});

test('hit walls rewrite only their own instances; idle buildings are not re-placed', () => {
  const n = siegeFrames();
  expect(n.wall).toEqual(Array(FRAMES).fill(HITS));
  expect(n.model).toEqual(Array(FRAMES).fill(0));
});

test('touched-wall updates leave the same instances as a full rebuild', () => {
  siegeFrames();
  const im = wallMeshes.wall;
  const part = [Float32Array.from(im.instanceMatrix.array), Float32Array.from(im.instanceColor?.array ?? [])];
  grid.LAYOUT.wallVer++;
  calls.setInstance = 0;
  bView(1 / 60);
  expect(calls.setInstance).toBe(WALLS);
  expect(part).toEqual([Float32Array.from(im.instanceMatrix.array), Float32Array.from(im.instanceColor?.array ?? [])]);
});

/** Sorted "matrix|colour" strings of the drawn rows: a swap-remove keeps no order, a rebuild does. */
function rows(): string[] {
  const out: string[] = [];
  for (const im of Object.values(wallMeshes)) {
    const m = im.instanceMatrix.array;
    const c = im.instanceColor?.array ?? [];
    for (let i = 0; i < im.count; i++) out.push(`${m.slice(i * 16, i * 16 + 16)}|${c.slice(i * 3, i * 3 + 3)}`);
  }
  return out.sort();
}
function incrementalEqualsRebuild(): void {
  const part = rows();
  const counts = [wallMeshes.wall.count, wallMeshes.swall.count];
  grid.LAYOUT.wallVer++;
  bView(1 / 60);
  expect([wallMeshes.wall.count, wallMeshes.swall.count]).toEqual(counts);
  expect(part).toEqual(rows());
}

test('placing one wall appends a row: <= 2 setInstance, no bounds recompute, same rows as a rebuild', () => {
  bView(1 / 60);
  const before = wallMeshes.wall.count;
  calls.setInstance = 0;
  boundsCalc.mockClear();
  const b = placeBuilding('wall', ...freeNearFp('wall', 0, -45), true);
  bView(1 / 60);
  expect(calls.setInstance).toBeLessThanOrEqual(2);
  expect(boundsCalc).not.toHaveBeenCalled();
  expect(wallMeshes.wall.count).toBe(before + 1);
  const sphere = wallMeshes.wall.boundingSphere;
  expect(sphere?.containsPoint(new THREE.Vector3(b.x, 0, b.z))).toBe(true);
  incrementalEqualsRebuild();
});

test('destroying one wall swaps the last row in: <= 2 setInstance, no bounds recompute, same rows as a rebuild', () => {
  const ws = walls();
  const before = wallMeshes.wall.count;
  calls.setInstance = 0;
  boundsCalc.mockClear();
  bDamage(ws[3], 1e9, 'normal');
  bView(1 / 60);
  expect(ws[3].alive).toBe(false);
  expect(calls.setInstance).toBeLessThanOrEqual(2);
  expect(boundsCalc).not.toHaveBeenCalled();
  expect(wallMeshes.wall.count).toBe(before - 1);
  incrementalEqualsRebuild();
});

test('a wall placed and destroyed between two frames leaves no row', () => {
  bView(1 / 60);
  const before = wallMeshes.wall.count;
  const b = placeBuilding('wall', ...freeNearFp('wall', 5, -45), true);
  bDamage(b, 1e9, 'normal');
  bView(1 / 60);
  expect(wallMeshes.wall.count).toBe(before);
  incrementalEqualsRebuild();
});

test('a building hurt below the ignite line is drawn again', () => {
  const h = houses()[0];
  h.hp = h.mhp * BLD_RULES.ignite * 0.9;
  modelSets.mockClear();
  bView(1 / 60);
  expect(modelSets.mock.calls.length).toBe(1);
});

test('a settled ballista recoils on a shot at a stationary target; an idle one is still skipped', () => {
  const T = BUILDING_FX.turret;
  houses()[0].hp = houses()[0].mhp; // hurt by the previous test
  const b = placeBuilding('ballista', ...freeNearFp('ballista', 0, 40), true);
  bView(1 / 60);
  const top = bldView(b)?.top;
  if (!top) throw new Error('no turret');
  expect(top.position.y).toBe(T.y);
  modelSets.mockClear();
  bView(1 / 60);
  expect(modelSets.mock.calls.length).toBe(0);
  b.shotT = G.time;
  bView(1 / 60);
  expect(top.position.y).toBeLessThan(T.y);
  expect(modelSets.mock.calls.length).toBeGreaterThan(0);
});

test('walls built on an elevated highland plateau sit at groundY instead of buried at y = 0', () => {
  const [wx, wz] = freeNearFp('wall', 10, -45);
  const c = grid.cellIdx(wx, wz);
  // Raise the cell and its 3x3 neighbourhood to a Level 2 plateau (4.8 m)
  const ix0 = c % grid.N;
  const iz0 = Math.floor(c / grid.N);
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) grid.gHeight[(iz0 + dz) * grid.N + (ix0 + dx)] = 4.8;
  cornerHeights();
  const b = placeBuilding('wall', wx, wz, true);
  bView(1 / 60);
  const im = wallMeshes.wall;
  const row = im.count - 1;
  expect(im.instanceMatrix.array[row * 16 + 13]).toBeCloseTo(4.8, 3);
  expect(im.boundingSphere?.containsPoint(new THREE.Vector3(b.x, 4.8, b.z))).toBe(true);
});
