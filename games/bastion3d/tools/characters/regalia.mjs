// Fit the priest's eclipse sceptre and the night elite's bone spurs into their existing atlas and joint budget.
import { Vector3 } from 'three/webgpu';
import { sharp } from './deps.mjs';
import { mq, pos } from './mixamo-source.mjs';

async function swatches(pr) {
  const image = pr.getMaterial().getBaseColorTexture().getImage();
  const { data, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const colors = [
    [75, 47, 48],
    [218, 162, 94],
    [215, 34, 53],
    [196, 178, 212],
    [80, 39, 102],
  ];
  return colors.map(([r, g, b]) => {
    let score = Number.POSITIVE_INFINITY;
    let j = 0;
    for (let i = 0; i < width * height; i += 7) {
      const k = i * 3;
      const d = (data[k] - r) ** 2 + (data[k + 1] - g) ** 2 + (data[k + 2] - b) ** 2;
      if (d < score) {
        score = d;
        j = i;
      }
    }
    return [((j % width) + 0.5) / width, (Math.floor(j / width) + 0.5) / height];
  });
}
function ring(y, r, x = 0) {
  return Array.from(
    { length: 4 },
    (_, i) => new Vector3(x + r * Math.cos((i * Math.PI) / 2), y, r * Math.sin((i * Math.PI) / 2)),
  );
}
function rod(draw, levels) {
  for (let i = 1; i < levels.length; i++) {
    const [h, r, x, col] = levels[i];
    const a = ring(...levels[i - 1]);
    const b = ring(h, r, x);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      if (levels[i - 1][1]) draw(col, a[j], b[j], a[k]);
      if (r) draw(col, b[j], b[k], a[k]);
    }
  }
}
function relic(tri) {
  rod(tri, [
    [-1.09, 0, 0],
    [-0.98, 0.046, 0, 1],
    [-0.93, 0.028, 0, 1],
    [0.64, 0.028, 0, 0],
    [0.72, 0.065, 0, 1],
    [0.8, 0, 0, 1],
  ]);
  for (const s of [-1, 1])
    rod(tri, [
      [0.67, 0.045, 0],
      [0.8, 0.035, 0.132 * s, 1],
      [0.925, 0.025, 0.15 * s, 1],
      [1.035, 0, 0.095 * s, 1],
    ]);
  rod(tri, [
    [0.766, 0, 0],
    [0.89, 0.086, 0, 2],
    [1.055, 0, 0, 2],
  ]);
}
function talons(tri) {
  for (const d of [-1, 0, 1])
    rod(tri, [
      [0, 0.029, d * 0.047],
      [0.14, 0.024, d * 0.062, 4],
      [0.293 - 0.054 * Math.abs(d), 0, d * 0.068, 3],
    ]);
}
function append(acc, values) {
  const a = acc.getArray();
  const out = new a.constructor(a.length + values.length);
  out.set(a);
  out.set(values, a.length);
  acc.setArray(out);
}
export async function regalia(rig) {
  const { id, pr, byName, bones } = rig;
  if (id !== '17B' && id !== '16C') return;
  const priest = id === '17B';
  const atlas = await swatches(pr);
  const extra = Object.fromEntries(pr.listSemantics().map((k) => [k, []]));
  const indices = [];
  const base = pr.getAttribute('POSITION').getCount();
  for (const s of priest ? [-1] : [-1, 1]) {
    const wrist = byName.get(s === 1 ? 'LeftHand' : 'RightHand');
    const anchor = pos(wrist).add(priest ? new Vector3(0.01, -0.14, 0.047) : new Vector3(s * 0.055, -0.152, 0.021));
    const q = priest ? mq(Math.PI / 2) : mq(2.98, 0, s * 0.19);
    const draw = (col, a, b, c) => {
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize().applyQuaternion(q);
      for (const point of [a, b, c]) {
        extra.POSITION.push(...point.clone().applyQuaternion(q).add(anchor).toArray());
        extra.NORMAL.push(...normal.toArray());
        extra.TEXCOORD_0.push(...atlas[col]);
        extra._PART.push(6);
        extra._BLEND.push(6, 0);
        extra.JOINTS_0.push(bones.indexOf(wrist), 0, 0, 0);
        extra.WEIGHTS_0.push(65535, 0, 0, 0);
        indices.push(base + indices.length);
      }
    };
    if (priest) relic(draw);
    else talons(draw);
  }
  for (const [key, values] of Object.entries(extra)) append(pr.getAttribute(key), values);
  append(pr.getIndices(), indices);
}
