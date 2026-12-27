// Freeze rings use the same transforms after large bursts, slot reuse and camera-only frames.
import * as T from 'three/webgpu';
import { expect, it } from 'vitest';
import { FrostPoses } from './frost-pose.ts';

it('leaves every chip at its original scale, inclination and spin for each target', () => {
  const f = new FrostPoses(3);
  const up = new T.Vector3(0, 1, 0);
  const result = new Float32Array(3 * 16);
  const want = new Float32Array(3 * 16);
  for (const key of [-15, 12, 12, 524, 12, 10031, -15, -1e9]) {
    const body = { key, x: 1.212, y: 3, z: -key * 0.023, r: 1.75 };
    for (let n = 0; n < 3; n++) {
      body.x += 0.1;
      body.r *= 0.94;
      let k = 0;
      f.place(body, n);
      f.flush({
        remaining: 3,
        batch(poses, count) {
          k = count;
          result.set(poses);
        },
      });
      for (let i = 0; i < 3; i++) {
        const t = key + 2.1 * i;
        const c = Math.cos(t);
        const s = Math.sin(t);
        const pos = new T.Vector3(body.x + c * body.r * 0.9, n + 0.12 + i * 0.05, body.z + s * body.r * 0.9);
        const q = new T.Quaternion().setFromUnitVectors(up, new T.Vector3(c * 0.7, 1, s * 0.7).normalize());
        q.multiply(new T.Quaternion().setFromAxisAngle(up, t));
        new T.Matrix4().compose(pos, q, new T.Vector3(0.4, 0.55, 0.4)).toArray(want, 16 * i);
      }
      expect(k).toBe(3);
      expect(result).toEqual(want);
    }
  }
});
