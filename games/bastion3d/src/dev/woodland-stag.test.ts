// The crowned stag's circle skill and aura keep to their radius and pools, and the aura's thorns stay where they grew.
import { Object3D, Vector3 } from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { BRIAR_AURA, THORN_BLOOM, WITHER } from '../data/thornwood-skills.ts';
import { ThornBloom } from './woodland-bloom.ts';
import { BriarAura } from './woodland-briar.ts';
import type { Moment, WoodlandFx } from './woodland-fx.ts';
import { SPENT } from './woodland-thorns.ts';

vi.mock('../world/heights.ts', () => ({ groundY: () => 0 }));
vi.mock('../render/render.ts', async () => ({ camera: new (await import('three/webgpu')).PerspectiveCamera() }));

/** Effect layers that only note where thorns were planted this frame. */
function recorder() {
  const thorns: [x: number, z: number][] = [];
  const pool = { tint: () => {}, push: (x: number, _: number, z: number) => thorns.push([x, z]) };
  const none = () => {};
  const layers = { dust: none, leaf: none, drop: none, fling: none, toss: none, ground: { strike: none } };
  const fx = { ...layers, props: { spire: pool, arch: pool, creeper: { tint: none, push: none }, crown: pool } };
  return { thorns, fx: fx as unknown as WoodlandFx };
}

const moment = (): Moment => ({
  ...{ t: 0, dt: 1 / 60, jump: true, phase: -1, duration: 2, cast: -1, skill: 0 },
  ...{ target: false, aim: new Vector3(), view: 20 },
});

const reach = (thorns: [number, number][], x: number) => Math.max(...thorns.map((t) => Math.hypot(t[0] - x, t[1])));

test('the aura grows thorns only within its radius and leaves them behind to wither', () => {
  const { fx, thorns } = recorder();
  const aura = new BriarAura();
  const stag = new Object3D();
  const m = moment();
  aura.draw(fx, m, stag);
  expect(thorns.length).toBeGreaterThan(25);
  expect(reach(thorns, 0)).toBeLessThan(BRIAR_AURA.radius + 0.4);
  const planted = new Set(thorns.map(String));
  stag.position.x = 1.9 * BRIAR_AURA.radius;
  m.jump = false;
  thorns.length = 0;
  aura.draw(fx, m, stag);
  const kept = thorns.filter((t) => planted.has(String(t)));
  expect(kept.length).toBe(planted.size);
  for (m.t = 0; m.t < SPENT * WITHER + 0.1; m.t += m.dt) aura.draw(fx, m, stag);
  thorns.length = 0;
  aura.draw(fx, m, stag);
  expect(thorns.length).toBeGreaterThan(25);
  expect(reach(thorns, stag.position.x)).toBeLessThan(BRIAR_AURA.radius + 0.4);
});

test('the circle skill fills its radius, no more, and leaves room for him', () => {
  const { fx, thorns } = recorder();
  const m = { ...moment(), jump: false, cast: 3 };
  new ThornBloom().draw(fx, m, new Object3D());
  expect(reach(thorns, 0)).toBeLessThanOrEqual(THORN_BLOOM.radius);
  expect(reach(thorns, 0)).toBeGreaterThan(THORN_BLOOM.radius - 1);
  expect(Math.min(...thorns.map((t) => Math.hypot(...t)))).toBeGreaterThan(1);
});
