// Static weapon silhouettes. All casts instance these three meshes.
import * as T from 'three/webgpu';
import { WAVE } from '../data/awakening.ts';
// A chipped hexagonal prism with a sloping termination and different side / cap facets.
export function prism(): T.BufferGeometry {
  const v: number[] = [];
  const u: number[] = [];
  const tri = (a: number[], b: number[], c: number[], ab: number[], bb: number[], cb: number[]) => {
    v.push(...a, ...b, ...c);
    u.push(...ab, ...bb, ...cb);
  };
  const foot: number[][] = [];
  const hip: number[][] = [];
  const tip = [0.44, 1, 0.23];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const b = 0.77 + 0.13 * Math.sin(k * 8);
    foot.push([0.69 * Math.cos(a), -0.08, 0.5 * Math.sin(a)]);
    hip.push([Math.cos(a) * b, 0.54 + 0.18 * Math.cos(a + 0.5), Math.sin(a) * b * 0.68]);
  }
  for (let k = 0; k < 6; k++) {
    const m = (k + 1) % 6;
    tri(foot[k], hip[k], foot[m], [0, 0], [0, 1], [1, 0]);
    tri(foot[m], hip[k], hip[m], [1, 0], [0, 1], [1, 1]);
    tri(hip[m], hip[k], tip, [1, 1], [0, 1], [0.5, 1.6]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  g.computeVertexNormals();
  return g;
}
// Local +Z is flight, z=1 is the actual interpolated tip. Split bevels carry hot inlays.
export function broadhead(): T.BufferGeometry {
  const v: number[] = [];
  const uvs: number[] = [];
  function tri(a: number[], b: number[], c: number[], q: number) {
    for (const p of [a, b, c, c, b, a]) {
      v.push(...p);
      uvs.push(q, p[2]);
    }
  }
  const tip = [0, 0, 1];
  const heel = [0, 0, 0.455];
  const back = [0, 0, 0.04];
  for (const side of [-1, 1]) {
    const ear = [0.158 * side, 0, 0.46];
    const hook = [0.086 * side, 0, 0.49];
    const notch = [0.058 * side, 0, 0.54];
    for (const f of [-1, 1]) {
      const high = [0, 0.062 * f, 0.655];
      const tail = [0, 0.024 * f, 0.071];
      const rib = [0.026 * side, 0, 0.1];
      tri(tip, high, hook, 0.34);
      tri(tip, hook, ear, 0.98);
      tri(high, hook, notch, 0.74);
      tri(notch, heel, high, 0.14);
      tri(high, heel, tail, 0.41);
      tri(high, notch, rib, 0.26);
      tri(high, rib, tail, 0.67);
      tri(tail, rib, back, 0.79);
      tri([0, 0.03 * f, 0.29], [side * 0.112, 0.018 * f, -0.032], [side * 0.038, 0, 0.053], 0.85);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}
// Streamlines follow the actual 124 degree attack fan. The dark interior cuts the background before bloom.
export function reaperGeo(): T.BufferGeometry {
  const g = new T.BufferGeometry();
  const v: number[] = [];
  const idx: number[] = [];
  const n = 90;
  for (let j = 0; j <= n; j++) {
    const f = j / n;
    const theta = (f * 2 - 1) * WAVE.half;
    for (let k = 0; k < 2; k++) {
      const r = k ? 1.018 : 0.36;
      v.push(Math.sin(theta) * r, (f - 0.5) * 1.21 + 0.13 * Math.sin(5 * f) + (k ? 0.04 : -0.19), Math.cos(theta) * r);
    }
    if (j) {
      const i = j * 2;
      idx.push(i - 2, i - 1, i, i - 1, i + 1, i);
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
