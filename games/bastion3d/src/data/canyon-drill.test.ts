// Damage and immunity belong to the aura. The sample choreography can be replayed at any frame rate.
import { expect, test } from 'vitest';
import { burnInAura, FLAME_AURA } from './caldera.ts';
import { AuraRun, circuit, LAP, RING_TEST } from './canyon-drill.ts';

const { flat, fraction, radius, interval } = FLAME_AURA;
test('patrol walks continuously round both bends and never jumps on repeat', () => {
  const pose = { x: 0, z: 0, yaw: 0 };
  const { turn, length } = LAP;
  const step = 0.005;
  const half = length + Math.PI * turn;
  for (const corner of [length, half, half + length, 2 * half]) {
    circuit(pose, corner - step, turn, length);
    const { x, z, yaw } = pose;
    circuit(pose, corner + step, turn, length);
    expect(Math.hypot(pose.x - x, pose.z - z)).toBeCloseTo(step * 2, 5);
    expect(Math.cos(pose.yaw - yaw)).toBeCloseTo(1, 4);
  }
});
const victim = () => ({ health: 1800, maxHealth: 2511, boss: false, enemy: true, exposure: 0 });
test('each complete second charges flat damage plus a fraction of maximum HP, retaining fractions', () => {
  const v = victim();
  const loss = flat + fraction * v.maxHealth;
  expect(burnInAura(v, radius ** 2, interval * 0.5)).toBe(0);
  expect(burnInAura(v, radius ** 2, interval * 0.5)).toBeCloseTo(loss);
  expect(burnInAura(v, 0, interval * 3.2)).toBeCloseTo(loss * 3);
  expect(v.health).toBeCloseTo(1800 - 4 * loss);
  expect(v.exposure).toBeCloseTo(interval * 0.2);
});
test('all bosses and allies are immune. Death, escape and loss of hostility clear exposure', () => {
  const v = victim();
  burnInAura(v, 0, interval * 0.9);
  expect(burnInAura(v, radius ** 2 + 0.01, interval * 2)).toBe(0);
  expect(burnInAura(v, 0, interval * 0.2)).toBe(0);
  v.boss = true;
  expect(burnInAura(v, 0, interval * 10)).toBe(0);
  v.boss = false;
  v.enemy = false;
  expect(burnInAura(v, 0, interval * 5)).toBe(0);
  expect(v.exposure).toBe(0);
  v.enemy = true;
  v.health = 1;
  expect(burnInAura(v, 0, interval)).toBe(1);
  expect(burnInAura(v, 0, interval)).toBe(0);
  expect(v.health).toBe(0);
});
test('the crossing unit takes multiple ticks inside and none on the way back, replay matches direct seek', () => {
  const walk = new AuraRun(RING_TEST[0]);
  const end = LAP.seconds * 0.5;
  walk.at(end);
  expect(walk.health).toBeLessThan(walk.maxHealth - walk.lastDamage);
  const left = walk.health;
  walk.at(LAP.seconds);
  expect(walk.health).toBe(left);
  expect(walk.pose.x).toBeCloseTo(walk.spec.x);
  walk.at(0.1);
  expect(walk.health).toBe(walk.maxHealth);
  for (let i = 0; i <= 100; i++) walk.at((i * end) / 100);
  expect(walk.health).toBe(left);
  const guard = new AuraRun(RING_TEST[1]);
  guard.at(end);
  expect(guard.health).toBeCloseTo(guard.maxHealth - Math.floor(end / interval) * (flat + fraction * guard.maxHealth));
  const boss = new AuraRun(RING_TEST[2]);
  expect(Math.hypot(boss.pose.x, boss.pose.z)).toBeLessThan(radius);
  boss.at(LAP.seconds);
  expect(boss.health).toBe(boss.maxHealth);
});
