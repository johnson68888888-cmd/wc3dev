// The visual travels only during a strike. It opens exactly at contact and shares one bounded pool.
import { Bone, Skeleton } from 'three/webgpu';
import { beforeAll, expect, test } from 'vitest';
import { guardOffset, RANK_BURST, ZOMBIE, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { capturePalms } from '../render/silk-pose.ts';
import { Silk, silkFlight } from './silk.ts';

beforeAll(() => {
  const skin = new Skeleton(
    ['Left', 'Right'].map((side, i) => {
      const b = new Bone();
      b.name = `${side}HandIndex1`;
      b.position.set(i ? -0.24 : 0.24, 1.75, 0.34);
      b.updateMatrixWorld();
      return b;
    }),
  );
  for (let i = 0; i <= 40; i++) capturePalms(skin, i);
});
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

test('strand speed is distance based across both spider sizes and ends at the damage key', () => {
  for (const type of [ZTYPE.walker, ZTYPE.fat]) {
    const period = ZT[type].atk;
    const silk = new Silk();
    const phase = silkFlight(5.6, period);
    expect(phase * period).toBeCloseTo(5.6 / RANK_BURST.silk.speed);
    expect(silkFlight(0.1, period)).toBeGreaterThan(0.1 / RANK_BURST.silk.speed / period);
    expect(silkFlight(RANK_BURST.silk.range, period)).toBeLessThan(ZOMBIE.hitAt - guardOffset(ZRANK.leader, 0));
    const cast = (u: number) => silk.cast(ZOMBIE.hitAt - u * phase, 0, 0, -0.34, 0, 1, 0, 1, 5.6, period);
    cast(1.01);
    expect(silk.tip.t).toBe(0);
    cast(0.5);
    expect(silk.tip.z).toBeCloseTo(2.8);
    cast(0);
    expect(silk.tip.z).toBeCloseTo(5.6);
    expect(silk.tip.y).toBeCloseTo(1);
  }
});
