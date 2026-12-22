// The arrowhead of light, instanced by every shot.
import * as T from 'three/webgpu';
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
