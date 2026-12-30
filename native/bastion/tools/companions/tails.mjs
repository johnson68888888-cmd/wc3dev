// Separate the brush at the sacrum. All nine keep Tripo's original fur islands and independent hinges.
import { Euler, Quaternion } from 'three';
import { brushes } from './forms.mjs';
import { chain, crest, smooth, TAU } from './skeleton.mjs';

const root = [0.024, 0.351, -0.054];
const masks = [];
export function tailSkin(i) {
  return masks[i];
}

function duplicateBrush(p, ids, n) {
  for (const attr of p.listAttributes()) {
    const source = attr.getArray();
    const d = attr.getElementSize();
    const data = new Float32Array((n + ids.length * 8) * d);
    data.set(source);
    for (let i = 0; i < 8; i++)
      for (const [k, j] of ids.entries()) {
        data.set(source.subarray(j * d, j * d + d), (n + i * ids.length + k) * d);
      }
    attr.setArray(data);
  }
}

function isolate(p, a) {
  const tail = new Set();
  const src = p.getIndices().getArray();
  const indices = Array.from(src);
  const brush = [];
  for (let i = 0; i < src.length; i += 3) {
    const ids = src.subarray(i, i + 3);
    const centre = Array.from(ids, (j) => a.getElement(j, []));
    if (centre.every(([, y, z]) => z < -0.046 - (y < 0.278 ? 0.053 : 0))) {
      brush.push(...ids);
      for (const j of ids) tail.add(j);
    }
  }
  return { tail, brush, indices };
}

export function plumes(r) {
  masks.length = 0;
  const p = r.p;
  const a = p.getAttribute('POSITION');
  const { tail, brush, indices } = isolate(p, a);
  const offset = new Map(Array.from(tail, (j, i) => [j, i]));
  const n = a.getCount();
  const ids = Array.from(tail);
  duplicateBrush(p, ids, n);
  for (let i = 0; i < 9; i++) {
    const first = n + (i - 1) * ids.length;
    if (i) for (const j of brush) indices.push(first + offset.get(j));
    const names = [`Fan${i}`, `Arc${i}`, `Silk${i}`];
    r.joint(names[0], 'Pelvis', root);
    r.joint(names[1], names[0], [0.023, 0.36, -0.264]);
    r.joint(names[2], names[1], [0.019, 0.346, -0.522]);
    for (const [k, j] of ids.entries()) {
      const z = a.getElement(j, [])[2];
      masks[i ? first + k : j] = chain(['Pelvis', ...names], [0.06, 0.196, 0.343], -z, 0.061);
    }
  }
  taper(a, n, ids.length);
  p.getIndices().setArray(Uint32Array.from(indices));
}

function taper(a, startOfCopies, stride) {
  const values = a.getArray();
  for (const [j, row] of masks.entries())
    if (row) {
      const start = 3 * j;
      const width = smooth(0.074, 0.224, -values[start + 2]);
      const stretch = smooth(0.068, 0.438, -values[start + 2]);
      values[start] += (0.02 - values[start]) * 0.386 * width;
      values[start + 1] += (0.349 - values[start + 1]) * 0.357 * width;
      const jTail = j < startOfCopies ? 0 : 1 + Math.floor((j - startOfCopies) / stride);
      values[start + 2] -= brushes[jTail] * stretch;
    }
}

export function tails(pose, clip, t) {
  const u = t * TAU;
  const fan = clip === 'Arrive' ? smooth(0.17, 0.82, t) : clip === 'Attack' ? 1 + 0.106 * crest(0.17, 0.614, 1, t) : 1;
  const spread = fan * (clip === 'Walk' ? 0.63 : clip === 'Die' ? 1 - 0.84 * smooth(0.1, 0.81, t) : 1);
  for (let i = 0; i < 9; i++) {
    const side = (i % 2 ? 1 : -1) * Math.ceil(i / 2);
    const phase = u + i * 0.73;
    const arc = Math.abs(side);
    const rise = (0.924 - 0.057 * arc - 0.118 * (arc % 2)) * spread + 0.118 * Math.cos(phase);
    const sweep = side * 0.407 * spread + 0.047 * Math.sin(phase);
    const rotation = new Euler(rise, 0.038 * Math.cos(phase), -sweep, 'ZXY');
    const q = new Quaternion().setFromEuler(rotation);
    const { x, y, z } = new Euler().setFromQuaternion(q, 'YXZ');
    pose[`Fan${i}`] = [x, y, z];
    pose[`Arc${i}`] = [
      0.519 * spread + 0.193 * Math.sin(phase - 1.07),
      0.103 * Math.cos(phase - 1.37) - side * 0.042 * spread,
      0,
    ];
    pose[`Silk${i}`] = [
      0.49 * spread + 0.39 * Math.sin(phase - 2.11),
      0.221 * Math.cos(phase - 2.11) + side * 0.151 * spread,
      0,
    ];
  }
}
