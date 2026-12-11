// FxInstances: live instances drawn and moved, spent ones dropped, oldest slot reused, clear.
import { MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { FxInstances, type FxShot } from './fx-instances.ts';

const shot = (o: Partial<FxShot> = {}): FxShot => ({
  ...{ x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, sx: 1, sy: 1, sz: 1, life: 1 },
  ...o,
});
const pool = (n: number): FxInstances => new FxInstances(new PlaneGeometry(), () => new MeshBasicNodeMaterial(), n);

describe('FxInstances', () => {
  it('draws live instances, moves them, drops them after their life', () => {
    const p = pool(4);
    p.fire(shot({ x: 1, vx: 2, life: 1 }));
    p.fire(shot({ life: 0.3 }));
    p.step(0.25);
    expect(p.mesh.count).toBe(2);
    expect(p.mesh.instanceMatrix.array[12]).toBeCloseTo(1.5);
    p.step(0.25);
    expect(p.mesh.count).toBe(1);
    p.step(1);
    expect(p.mesh.visible).toBe(false);
  });
  it('uploads the progress and seed of every live instance', () => {
    const p = pool(8);
    for (let i = 0; i < 5; i++) p.fire(shot());
    p.step(0.1);
    expect(p.ts.updateRanges).toEqual([{ start: 0, count: 5 * 2 }]);
  });
  it('scales each axis and reuses the oldest slot when full', () => {
    const p = pool(2);
    p.fire(shot({ sx: 2, sy: 3, sz: 4 }));
    p.step(0.01);
    const m = p.mesh.instanceMatrix.array;
    expect([m[0], m[5], m[10]]).toEqual([2, 3, 4]);
    p.fire(shot());
    p.fire(shot({ x: 9 }));
    p.step(0.01);
    expect(p.mesh.count).toBe(2);
    expect([m[12], m[28]]).toEqual([9, 0]);
  });
  it('shape scales each axis over life', () => {
    const p = new FxInstances(
      new PlaneGeometry(),
      () => new MeshBasicNodeMaterial(),
      1,
      (t, k) => {
        k[1] = t * 10;
      },
    );
    p.fire(shot({ sy: 2, life: 1 }));
    p.step(0.5);
    expect(p.mesh.instanceMatrix.array[5]).toBeCloseTo(10);
  });
  it('clear ends everything', () => {
    const p = pool(3);
    p.fire(shot());
    p.clear();
    expect(p.mesh.visible).toBe(false);
  });
});
