// The visual travels only during a strike. It opens exactly at contact and shares one bounded pool.
import { expect, test } from 'vitest';
import { ZOMBIE } from '../data/zombies.ts';
import { Silk } from './silk.ts';

test('silk meets at the target and disappears after the attack', () => {
  const silk = new Silk();
  const cast = (phase: number) => silk.cast(phase, 1, 0, 1, 0, 1, 1, 1, 2);
  cast(0);
  silk.end();
  expect(silk.mesh.visible).toBe(false);
  cast(ZOMBIE.hitAt - 0.06);
  silk.end();
  expect(silk.mesh.count).toBe(3);
  cast(ZOMBIE.hitAt);
  silk.end();
  expect(silk.mesh.count).toBe(27);
  for (let i = 0; i < 1000; i++) cast(ZOMBIE.hitAt);
  silk.end();
  expect(silk.mesh.count).toBe(silk.mesh.instanceMatrix.count);
  expect(silk.mesh.instanceMatrix.array.every(Number.isFinite)).toBe(true);
  cast(0.99);
  silk.end();
  expect(silk.mesh.visible).toBe(false);
});
