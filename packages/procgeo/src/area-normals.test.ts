// A moving surface must produce the same normals as a static build, including degenerate triangles.
import * as T from 'three/webgpu';
import { expect, test } from 'vitest';
import { areaNormals } from './normals.ts';

test('area weighting matches three through repeated deformations, flat faces and isolated vertices', () => {
  const geo = new T.PlaneGeometry(5, 6, 10, 26);
  const p = geo.getAttribute('position').array as Float32Array;
  const n = new Float32Array(p.length);
  for (const Index of [Uint16Array, Uint32Array]) {
    const index = new Index(geo.getIndex()?.array ?? []);
    index.fill(0, 0, 9);
    geo.setIndex(new T.BufferAttribute(index, 1));
    for (const scale of [1, -0.02, 0, 3]) {
      for (let i = 2; i < p.length; i += 3) p[i] = scale * Math.sin(i * 4.1);
      geo.computeVertexNormals();
      areaNormals(p, index, n);
      expect(n).toEqual(geo.getAttribute('normal').array);
    }
  }
});
