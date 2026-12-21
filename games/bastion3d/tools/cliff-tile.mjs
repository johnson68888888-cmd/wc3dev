// Flatten the Tripo cliff into the ground shader's tiling rock face: node games/bastion3d/tools/cliff-tile.mjs
// Both long sides of art/terrain/cliff/source.glb are drawn straight on and joined end to end; see art/README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { req, sharp } from './characters/deps.mjs';

const { NodeIO } = req('@gltf-transform/core');
const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = process.argv[2] ?? path.join(root, 'games/bastion3d/src/assets/ground');
/** Output size, and how much larger the sides are drawn before they are averaged down. */
const SIZE = [2048, 512];
const OVER = 2;
/** The part of each side that is rock from edge to edge, model units: along the wall ± `half`, from the rubble at the
 *  foot up to the lowest lip. `join`: share of a side blended into the next one. */
const CROP = { half: 0.92, foot: -0.36, lip: 0.245, join: 0.09 };
const [W, H] = [(SIZE[0] / 2) * OVER, SIZE[1] * OVER];
const JOIN = Math.round(W * CROP.join);
const WIDE = W + JOIN;

const doc = await new NodeIO().read(path.join(root, 'art/terrain/cliff/source.glb'));
const [prim] = doc.getRoot().listMeshes()[0].listPrimitives();
const [pos, nor, uvs] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((k) => prim.getAttribute(k).getArray());
const index = prim.getIndices().getArray();
const mat = prim.getMaterial();
const pixels = async (tex) => sharp(tex.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const colour = await pixels(mat.getBaseColorTexture());
const bumps = await pixels(mat.getNormalTexture());

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Bilinear texel (0..1 per channel) at uv. */
function texel({ data, info }, u, v, to) {
  const x = Math.min(info.width - 1.001, Math.max(0, u * info.width - 0.5));
  const y = Math.min(info.height - 1.001, Math.max(0, v * info.height - 0.5));
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const o = (j * info.width + i) * 3;
  const row = info.width * 3;
  for (let c = 0; c < 3; c++) {
    const a = data[o + c] + (data[o + 3 + c] - data[o + c]) * (x - i);
    const b = data[o + row + c] + (data[o + row + 3 + c] - data[o + row + c]) * (x - i);
    to[c] = (a + (b - a) * (y - j)) / 255;
  }
  return to;
}
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

/** Directions of +u and -v over a triangle (glTF normal maps have green up), in view space. */
function frame(p, t) {
  const [e1, e2] = [1, 2].map((k) => [0, 1, 2].map((c) => p[k][c] - p[0][c]));
  const [a, b, c, d] = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[2][0] - t[0][0], t[2][1] - t[0][1]];
  const s = Math.sign(a * d - b * c) || 1;
  return [unit(e1.map((v, i) => (v * d - e2[i] * b) * s)), unit(e1.map((v, i) => (v * c - e2[i] * a) * s))];
}

/** One long side (`s`: which way it faces along x) as planes: linear rgb, normal (right, up, out) and depth. */
function side(s) {
  const face = {
    rgb: new Float32Array(WIDE * H * 3),
    nrm: new Float32Array(WIDE * H * 3),
    z: new Float32Array(WIDE * H),
  };
  face.z.fill(Number.NEGATIVE_INFINITY);
  const view = (a, i) => [-a[i * 3 + 2] * s, a[i * 3 + 1], a[i * 3] * s];
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]];
    triangle(
      face,
      v.map((i) => view(pos, i)),
      v.map((i) => view(nor, i)),
      v.map((i) => [uvs[i * 2], uvs[i * 2 + 1]]),
    );
  }
  return face;
}
function triangle(face, p, n, t) {
  const q = p.map(([x, y]) => [
    ((x + CROP.half) / (2 * CROP.half)) * WIDE,
    ((CROP.lip - y) / (CROP.lip - CROP.foot)) * H,
  ]);
  const area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]);
  if (Math.abs(area) < 1e-9) return;
  const [T, B] = frame(p, t);
  const span = (k, size) => {
    const v = q.map((a) => a[k]);
    return [Math.max(0, Math.floor(Math.min(...v))), Math.min(size - 1, Math.ceil(Math.max(...v)))];
  };
  const [x0, x1] = span(0, WIDE);
  const [y0, y1] = span(1, H);
  const c = [0, 0, 0];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const [dx, dy] = [x + 0.5 - q[0][0], y + 0.5 - q[0][1]];
      const w1 = (dx * (q[2][1] - q[0][1]) - dy * (q[2][0] - q[0][0])) / area;
      const w2 = ((q[1][0] - q[0][0]) * dy - (q[1][1] - q[0][1]) * dx) / area;
      const w0 = 1 - w1 - w2;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const at = (a, k) => w0 * a[0][k] + w1 * a[1][k] + w2 * a[2][k];
      const o = y * WIDE + x;
      const z = at(p, 2);
      if (z <= face.z[o]) continue;
      face.z[o] = z;
      texel(colour, at(t, 0), at(t, 1), c);
      for (let k = 0; k < 3; k++) face.rgb[o * 3 + k] = linear(c[k]);
      texel(bumps, at(t, 0), at(t, 1), c);
      const m = c.map((v) => v * 2 - 1);
      const N = unit([0, 1, 2].map((k) => at(n, k)));
      face.nrm.set(unit(N.map((v, k) => v * m[2] + T[k] * m[0] + B[k] * m[1])), o * 3);
    }
}

/** Box blur of one plane, `r` px each way, wrapping along the wall. */
function blur(a, w, h, r) {
  const pass = (src, n, m, step, line, wrap) => {
    const to = new Float32Array(src.length);
    const at = (i) => (wrap ? (i + n) % n : Math.min(n - 1, Math.max(0, i)));
    for (let j = 0; j < m; j++) {
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += src[j * line + at(i) * step];
      for (let i = 0; i < n; i++) {
        to[j * line + i * step] = sum / (2 * r + 1);
        sum += src[j * line + at(i + r + 1) * step] - src[j * line + at(i - r) * step];
      }
    }
    return to;
  };
  return pass(pass(a, w, h, 1, w, true), h, w, w, 1, false);
}

/** Share of the first of two overlapping sides, `u` of the way over the join: the one standing further out wins. */
const front = (u, za, zb) => (u < 1 ? Math.min(1, Math.max(0, (u - 0.5) * 3 + (za - zb) * 8 + 0.5)) || 0 : 1);
/** Both sides end to end, each covering the end of the other. */
function join(sides) {
  const w = 2 * W;
  const wall = { rgb: new Float32Array(w * H * 3), nrm: new Float32Array(w * H * 3), z: new Float32Array(w * H) };
  const mean = sides.map((f) => [0, 1, 2].map((k) => f.rgb.reduce((n, v, i) => (i % 3 === k ? n + v : n), 0)));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < w; x++) {
      const i = Math.floor(x / W);
      const u = x % W;
      const [a, b] = [sides[i], sides[1 - i]];
      const [oa, ob] = [y * WIDE + u, y * WIDE + W + u];
      const t = front(u / JOIN, a.z[oa], b.z[ob]);
      const o = y * w + x;
      // past a side's edge there is nothing (-Infinity, undefined) to mix in
      const mixed = (p, q) => (t === 1 ? p : t === 0 ? q : q + (p - q) * t);
      wall.z[o] = mixed(a.z[oa], b.z[ob]);
      for (let k = 0; k < 3; k++) {
        // the two sides were painted at different brightness
        const even = (j) => (mean[0][k] + mean[1][k]) / 2 / mean[j][k];
        wall.rgb[o * 3 + k] = mixed(a.rgb[oa * 3 + k] * even(i), b.rgb[ob * 3 + k] * even(1 - i));
        wall.nrm[o * 3 + k] = mixed(a.nrm[oa * 3 + k], b.nrm[ob * 3 + k]);
      }
    }
  return wall;
}

/** Colour × the shade of the clefts, stored as its square root like the baked ground layers. */
function colourTile({ rgb, z }) {
  const shade = new Float32Array(z.length).fill(1);
  for (const [r, k] of [
    [10, 5],
    [36, 3],
    [110, 1.2],
  ]) {
    const near = blur(z, 2 * W, H, r);
    for (let i = 0; i < z.length; i++) shade[i] *= 1 / (1 + k * Math.max(0, near[i] - z[i]) * 4);
  }
  return Buffer.from(rgb.map((v, i) => 255 * Math.sqrt(Math.min(1, v * shade[Math.floor(i / 3)]))));
}
/** Red and green: the normal along and up the wall; blue: how far the rock stands out from its surroundings. */
function reliefTile({ nrm, z }) {
  const near = blur(z, 2 * W, H, 110);
  const to = Buffer.alloc(z.length * 3);
  for (let i = 0; i < z.length; i++) {
    to[i * 3] = 127.5 + 127.5 * nrm[i * 3];
    to[i * 3 + 1] = 127.5 + 127.5 * nrm[i * 3 + 1];
    to[i * 3 + 2] = Math.min(255, Math.max(0, 127.5 + 700 * (z[i] - near[i])));
  }
  return to;
}

const wall = join([side(1), side(-1)]);
if (!wall.z.every(Number.isFinite)) throw Error('The crop reaches past the rock');
const raw = { raw: { width: 2 * W, height: H, channels: 3 } };
const [w, h] = SIZE;
await sharp(colourTile(wall), raw).resize(w, h).webp({ quality: 90 }).toFile(path.join(out, 'cliff.webp'));
await sharp(reliefTile(wall), raw)
  .resize(w / 2, h / 2)
  .webp({ lossless: true })
  .toFile(path.join(out, 'cliff-relief.webp'));
const metres = (2 * W * ((2 * CROP.half) / WIDE)) / (CROP.lip - CROP.foot);
for (const f of ['cliff.webp', 'cliff-relief.webp']) console.log(f, fs.statSync(path.join(out, f)).size, 'bytes');
console.log(`length : height = ${metres.toFixed(3)}`);
