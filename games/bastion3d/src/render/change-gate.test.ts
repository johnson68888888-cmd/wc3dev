// Change gate: unchanged keys report false without allocating; loot hover re-runs dropAt only when the key changes.
import { expect, test, vi } from 'vitest';

const spy = vi.hoisted(() => ({ dropAt: 0 }));
vi.mock('../input/picking.ts', () => ({
  dropAt: (): number => {
    spy.dropAt++;
    return -1;
  },
}));
vi.mock('./camera.ts', () => ({
  input: { pointer: { x: 0, y: 0, inside: true } },
  pointerOnWorld: (): boolean => true,
}));
vi.mock('../hud/state.ts', () => ({ aim: { value: null }, SESSION: { started: true }, tip: { value: null } }));
vi.mock('../hud/tooltip.tsx', () => ({ hideTip: (): void => {}, moveTip: (): void => {} }));
vi.mock('../hud/gear-text.ts', () => ({ compareTarget: (): null => null, gearTip: (): null => null }));
vi.mock('../gear/loot-view.ts', () => ({ LOOT_SHOW: { hover: -1 } }));
vi.mock('../gear/pickup.ts', () => ({ carryCheck: (): null => null }));
vi.mock('../buildings/place.ts', () => ({ place: { key: null } }));
vi.mock('../sim/reason.ts', () => ({ reasonText: (): string => '' }));
vi.mock('./render.ts', async () => ({ camera: new (await import('three/webgpu')).PerspectiveCamera() }));

const { createGate } = await import('./change-gate.ts');
const { input } = await import('./camera.ts');
const { lootHoverUpdate } = await import('../gear/loot-hover.ts');
const { camera } = await import('./render.ts');

test('identical keys report false, any changed element true', () => {
  const g = createGate(4);
  g.key.set([1, 2, 3, 4]);
  expect(g.changed()).toBe(true);
  expect(g.changed()).toBe(false);
  for (let i = 0; i < 4; i++) {
    g.key[i] = (g.key[i] as number) + 0.5;
    expect(g.changed()).toBe(true);
    expect(g.changed()).toBe(false);
  }
});

test('10k unchanged calls allocate < 4 KB', () => {
  const g = createGate(22);
  g.key.fill(1.5);
  g.changed();
  const heap = (calls: number): number => {
    const before = process.memoryUsage().heapUsed;
    let n = 0;
    for (let i = 0; i < calls; i++) if (g.changed()) n++;
    // Matcher allocations (and any GC they trigger) are outside the measured loop.
    const delta = process.memoryUsage().heapUsed - before;
    expect(n).toBe(0);
    return delta;
  };
  // V8's background compiler adds to some windows; an allocation per call would be in every one
  const least = (calls: number): number => Math.min(...Array.from({ length: 20 }, () => heap(calls)));
  least(10000);
  // the empty run measures what the two heap readings themselves cost
  const idle = least(0);
  const busy = least(10000);
  expect(busy - idle).toBeLessThan(4096);
});

test('loot hover calls dropAt only when pointer or camera changed, and every 8th frame', () => {
  Object.assign(input.pointer, { x: 10, y: 20 });
  const run = (): number => {
    const b = spy.dropAt;
    lootHoverUpdate();
    return spy.dropAt - b;
  };
  expect(run()).toBe(1);
  expect(run()).toBe(0);
  input.pointer.x = 11;
  expect(run()).toBe(1);
  camera.matrixWorldInverse.elements[12] = 5;
  expect(run()).toBe(1);
  let calls = 0;
  for (let i = 0; i < 16; i++) calls += run();
  expect(calls).toBe(2);
});
