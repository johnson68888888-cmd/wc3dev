// The crowned stag's circle skill and aura keep to their radius and pools, and the blood of the aura leaves the ground
// where he stood and ends in his heart.
import { Object3D, Vector3 } from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { BLOOD_THIRST, THORN_BLOOM } from '../data/thornwood-skills.ts';
import { ThornBloom } from './woodland-bloom.ts';
import type { Moment, WoodlandFx } from './woodland-fx.ts';
import { BloodThirst } from './woodland-thirst.ts';

vi.mock('../world/heights.ts', () => ({ groundY: () => 0 }));
vi.mock('../render/render.ts', async () => ({ camera: new (await import('three/webgpu')).PerspectiveCamera() }));

/** Effect layers that only note where thorns, soaked ground and beads of blood were placed this frame. */
function recorder() {
  const thorns: [x: number, z: number][] = [];
  const soaked: [x: number, z: number, r: number][] = [];
  const beads: [x: number, z: number, y: number][] = [];
  const pool = { tint: () => {}, push: (x: number, _: number, z: number) => thorns.push([x, z]) };
  const none = () => {};
  const field = { ring: (x: number, z: number, _: number, r: number) => soaked.push([x, z, r]) };
  const fling = (p: Vector3) => beads.push([p.x, p.z, p.y]);
  const layers = {
    dust: none,
    leaf: none,
    drop: none,
    fling,
    toss: none,
    vapour: none,
    gore: { curtain: none, gob: none },
    ground: { strike: none, bleed: none, field },
  };
  const fx = { ...layers, props: { spire: pool, arch: pool, creeper: { tint: none, push: none }, crown: pool } };
  return { thorns, soaked, beads, fx: fx as unknown as WoodlandFx };
}

const moment = (): Moment => ({
  ...{ t: 0, dt: 1 / 60, jump: true, phase: -1, duration: 2, cast: -1, skill: 0 },
  ...{ target: false, aim: new Vector3(), view: 20 },
});

const reach = (spots: readonly (readonly number[])[], x: number) =>
  Math.max(...spots.map((s) => Math.hypot(s[0] - x, s[1])));

test('the aura soaks its radius and no more, and leaves the beads it raised where he stood', () => {
  const { fx, soaked, beads } = recorder();
  const aura = new BloodThirst();
  const stag = new Object3D();
  const heart = new Object3D();
  heart.position.y = 3;
  const m = { ...moment(), t: 10 };
  const draw = () => {
    soaked.length = beads.length = 0;
    stag.updateMatrixWorld(true);
    aura.draw(fx, m, stag, heart);
  };
  stag.add(heart);
  draw();
  const edge = Math.max(...soaked.map(([x, z, r]) => Math.hypot(x, z) + r));
  expect(edge).toBeLessThanOrEqual(BLOOD_THIRST.radius);
  expect(edge).toBeGreaterThan(BLOOD_THIRST.radius * 0.85);
  expect(reach(beads, 0)).toBeLessThan(BLOOD_THIRST.radius + 0.3);
  const low = beads.filter((b) => b[2] < 0.2).map(String);
  expect(low.length).toBeGreaterThan(5);
  stag.position.x = 3;
  m.jump = false;
  draw();
  const still = new Set(beads.map(String));
  expect(low.every((b) => still.has(b))).toBe(true);
});

test('every beat the heart drinks a swarm of beads', () => {
  const { fx, beads } = recorder();
  const aura = new BloodThirst();
  const heart = new Object3D();
  heart.position.y = 3;
  heart.updateMatrixWorld(true);
  const m = { ...moment(), t: 10 };
  let drunk = 0;
  for (let i = 0; i < 70; i++, m.t += m.dt, m.jump = false) {
    beads.length = 0;
    aura.draw(fx, m, new Object3D(), heart);
    drunk += beads.filter(([x, z, y]) => Math.hypot(x, z, y - 3) < 0.5).length;
  }
  expect(drunk).toBeGreaterThan(BLOOD_THIRST.beads / 2);
});

test('the circle skill fills its radius, no more, and leaves room for him', () => {
  const { fx, thorns } = recorder();
  const m = { ...moment(), jump: false };
  new ThornBloom(new Object3D()).draw(fx, { ...m, t: 1 }, { x: 0, z: 0, yaw: 0, at: 0, run: 0 });
  expect(reach(thorns, 0)).toBeLessThanOrEqual(THORN_BLOOM.radius);
  expect(reach(thorns, 0)).toBeGreaterThan(THORN_BLOOM.radius - 1);
  expect(Math.min(...thorns.map((t) => Math.hypot(...t)))).toBeGreaterThan(1);
});
