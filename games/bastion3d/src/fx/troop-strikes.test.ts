// Ground warnings, burst radius, fog and pooling on the shared strike buffers.
import { beforeEach, expect, test, vi } from 'vitest';

const { draw, check, stand, dust, light, clock } = vi.hoisted(() => ({
  draw: vi.fn(),
  check: { step: (_dt: number) => {}, seen: true, fog: false },
  stand: vi.fn(),
  dust: vi.fn(),
  light: { type: 'burst', x: 6, z: 3, radius: 4.5, at: 3, seconds: 1 },
  clock: { time: 2, troopWar: { queue: [] as unknown[] } },
}));
vi.mock('../sim/game-state.ts', () => ({ G: clock }));
vi.mock('../world/heights.ts', () => ({ groundY: (x: number, z: number) => x + 2 * z }));
vi.mock('../render/in-view.ts', () => ({ inView: () => check.seen }));
vi.mock('../world/vision.ts', () => ({ inSight: () => !check.fog }));
vi.mock('./fx.ts', () => ({
  onFxStep: (fn: (dt: number) => void) => {
    check.step = fn;
  },
}));
vi.mock('./particles.ts', () => ({ fxDust: dust }));
vi.mock('./ritual-batch.ts', () => ({ RITE: { ash: { stand } } }));
vi.mock('./ritual-mats.ts', () => ({ TONE: { rift: 1 } }));
vi.mock('./strike-batch.ts', () => ({ ribbonPoint: draw }));
const { clearTroopStrikes, troopImpact } = await import('./troop-strikes.ts');

beforeEach(() => {
  clearTroopStrikes();
  vi.clearAllMocks();
  clock.troopWar.queue.length = 0;
  clock.time = 2;
  check.fog = false;
  check.seen = true;
});

test('warning covers the exact cast radius across slopes, and brightens up to the hit', () => {
  clock.troopWar.queue.push(light);
  check.step(0.01);
  expect(draw.mock.calls.length).toBeGreaterThan(16);
  for (const [, x, y, z] of draw.mock.calls) {
    expect(Math.hypot(x - light.x, z - light.z)).toBeCloseTo(light.radius, 9);
    expect(y).toBeCloseTo(x + 2 * z + 0.08, 9);
  }
  const start = draw.mock.calls[0][8];
  draw.mockClear();
  clock.time += 0.95;
  check.step(0.01);
  expect(draw.mock.calls[0][8]).toBeGreaterThan(start);
  clock.troopWar.queue.length = 0;
  troopImpact(6, 0, 3, light.radius);
  check.step(0.07);
  expect(stand).toHaveBeenCalledWith(6, 12.06, 3, light.radius, 1, 0.8, 1);
  expect(dust).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 6; i++) check.step(0.07);
  vi.clearAllMocks();
  check.step(0.07);
  expect(stand).not.toHaveBeenCalled();
  expect(draw).not.toHaveBeenCalled();
});

test('off-camera or hidden in fog there is no glow, dust or ground decal', () => {
  clock.troopWar.queue.push(light);
  check.seen = false;
  troopImpact(0, 0, 0, 2);
  check.step(0.05);
  check.seen = true;
  check.fog = true;
  troopImpact(0, 0, 0, 2);
  check.step(0.05);
  expect(dust).not.toHaveBeenCalled();
  expect(draw).not.toHaveBeenCalled();
  expect(stand).not.toHaveBeenCalled();
});

test('a crowded frame caps visible work, and a level reset releases every slot', () => {
  for (let j = 0; j < 80; j++) troopImpact(0, 0, 0, 24);
  check.step(0.1);
  expect(stand).toHaveBeenCalledTimes(12);
  expect(dust).toHaveBeenCalledTimes(12);
  clearTroopStrikes();
  vi.clearAllMocks();
  troopImpact(2, 0, 0, 2);
  check.step(0.1);
  expect(stand).toHaveBeenCalledTimes(1);
});
