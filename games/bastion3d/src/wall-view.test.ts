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
vi.mock('./render.ts', async () => ({ scene: new (await import('three/webgpu')).Scene() }));
vi.mock('./materials.ts', async () => {
  const T = await import('three/webgpu');
  const mat = new T.MeshBasicNodeMaterial();
  return { M: new Proxy({}, { get: () => mat }) };
});
vi.mock('./building-models.ts', async () => {
  const T = await import('three/webgpu');
  const part = { geo: new T.BoxGeometry(), mat: new T.MeshBasicNodeMaterial() };
  return { FLAME_MOUNTS: {}, MODEL_KEYS: ['cc', 'house', 'ballista', 'ballistaTop'], modelParts: () => [part] };
});
vi.mock('./particles.ts', () => ({ FX: {}, R: () => 0.999, fxDust: () => {}, fxSparks: () => {} }));
vi.mock('./in-view.ts', () => ({ inView: () => false }));
vi.mock('./site-view.ts', () => ({ siteTake: () => ({}), siteGive: () => {}, siteSet: () => {}, siteFrame: () => {} }));
vi.mock('./site.ts', () => ({ siteUpdate: () => {}, terrUpdate: () => {} }));

const { ModelInstances } = await import('@wc3dev/render');
const { bDamage, BLD, placeBuilding } = await import('./buildings.ts');
const { bldView, bView } = await import('./building-view.ts');
const { BUILDING_FX, DAMAGE_FX } = await import('./data/view.ts');
const { G } = await import('./game-state.ts');
const grid = await import('./grid.ts'); // live bindings: the map is allocated later
const { freeNearFp, freshGame } = await import('./test-fixtures.ts');
const { wallMeshes } = await import('./wall-models.ts');

const WALLS = 1500;
const HOUSES = 60;
const HITS = 5;
const FRAMES = 4;
const modelSets = vi.spyOn(ModelInstances.prototype, 'set');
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

test('a building hurt below the smoke line is drawn again', () => {
  const h = houses()[0];
  h.hp = h.mhp * DAMAGE_FX.smoke * 0.9;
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
