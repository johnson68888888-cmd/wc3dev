// A new battle starts with neutral ground, no projectiles or fragments and the same warmed light set.
import * as T from 'three/webgpu';
import { expect, test } from 'vitest';
import { Impacts } from './cracks.ts';
import { Debris } from './debris.ts';
import { FlashLights } from './flash-lights.ts';
import { emit } from './particles.ts';
import { pointPools } from './pools.ts';
import { ShockRings } from './shock-rings.ts';

test('a reset clears both live and pending impacts and reuses the same slots', () => {
  const cracks = new Impacts(2);
  const chunks = new Debris(new T.BoxGeometry(), new T.MeshBasicNodeMaterial(), 4, () => 0.45);
  const rings = new ShockRings(3, { color: [1, 1, 1], blending: T.AdditiveBlending, inner: 0.5 });
  const lights = new FlashLights({ n: 2, color: 0xffffff, range: 10, decay: 2 });
  const fx = pointPools({ ash: { n: 4, color: [1, 1, 1], blending: T.AdditiveBlending, motion: {} } });
  const flash = lights.group.children[0] as T.PointLight;
  const burst = () => {
    cracks.add(4, 5, 2);
    chunks.burst(0, 0.3, 0, 1, 6, 0.1, 0.3, 1);
    rings.fire(4, 0, 5, 3, 1);
    lights.fire(4, 0, 5, 6);
    emit(fx.pools.ash, 0, 1, 0, 0, 0, 0, 1, 1);
  };
  const step = () => {
    chunks.step(0.1);
    rings.step(0.1);
    fx.step(0.1, 2);
  };
  burst();
  step();
  burst();
  for (const pool of [cracks, chunks, rings, lights, fx]) pool.clear();
  step();
  expect(cracks.slots.every((s) => s.w === 0)).toBe(true);
  expect(flash.intensity).toBe(0);
  expect([fx.pools.ash.sprite.count, rings.mesh.count, chunks.mesh.count]).toEqual([0, 0, 0]);
  burst();
  step();
  expect(lights.group.children[0]).toBe(flash);
  expect(flash.intensity).toBe(6);
  expect([fx.pools.ash.sprite.count, rings.mesh.count, chunks.mesh.count]).toEqual([1, 1, 1]);
});
