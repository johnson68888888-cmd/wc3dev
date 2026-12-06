// FlashLights: fire lights the oldest light, step fades every light at the pool's rate, lights never leave the group.
import type { PointLight } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { FlashLights } from './flash-lights.ts';

const POOL = { n: 2, color: 0xffffff, range: 10, decay: 2 } as const;

describe('FlashLights', () => {
  it('lights the oldest light and fades all of them', () => {
    const f = new FlashLights(POOL);
    const [a, b] = f.group.children as PointLight[];
    for (const x of [1, 2, 3]) f.fire(x, 0, 0, 10);
    expect([a?.position.x, b?.position.x]).toEqual([3, 2]);
    f.step(0.5);
    expect(a?.intensity).toBeCloseTo(10 * Math.exp(-POOL.decay * 0.5));
    expect(f.group.children).toHaveLength(POOL.n);
  });
});
