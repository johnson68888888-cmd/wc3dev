// The painted earth. ground.mjs lays it over the web's first ground layer; run alone, this replaces that layer in the
// baked files. The picture repeats by itself, so nothing is cut: its edges only meet over a narrow margin.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const picture = 'art/ground/dirt/reference.png';
const size = 1024;
const margin = 24;
// The means of the web layer it replaces, in linear light, so grass, paving and roads still blend with it.
const look = { rgb: [0.1616, 0.1221, 0.0822], height: 0.3605, rough: 0.9184, contrast: 0.8 };
const relief = { height: 0.0403, slope: 0.483, finish: -0.04, broad: 60 };

const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;

/** Box blur across the repeating edges. */
function blur(from, n, r) {
  const pass = (a) => {
    const out = new Float32Array(a.length);
    for (let y = 0; y < n; y++) {
      const at = (x) => a[y * n + ((x + n) % n)];
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += at(x);
      for (let x = 0; x < n; x++) {
        out[x * n + y] = sum / (2 * r + 1);
        sum += at(x + r + 1) - at(x - r);
      }
    }
    return out;
  };
  return pass(pass(from));
}

/** Let opposite edges meet halfway. */
function join(v, n) {
  for (const [along, across] of [
    [n, 1],
    [1, n],
  ]) {
    const step = Float32Array.from({ length: n }, (_, j) => v[j * along + (n - 1) * across] - v[j * along]);
    for (let j = 0; j < n; j++) {
      let gap = 0;
      for (let q = -3; q <= 3; q++) gap += step[(j + q + n) % n] / 7;
      for (let q = 0; q < margin; q++) {
        const part = 0.5 * gap * (1 - q / margin);
        v[j * along + q * across] += part;
        v[j * along + (n - 1 - q) * across] -= part;
      }
    }
  }
}

function heights(rgb, n) {
  const light = rgb[0].map((r, i) => Math.sqrt(Math.max(0, 0.2126 * r + 0.7152 * rgb[1][i] + 0.0722 * rgb[2][i])));
  const near = blur(blur(light, n, 1), n, 1);
  const far = blur(blur(light, n, relief.broad), n, relief.broad);
  const h = near.map((v, i) => v - far[i]);
  const middle = mean(h);
  const spread = Math.sqrt(mean(h.map((v) => (v - middle) ** 2)));
  return h.map((v) => (v - middle) / spread);
}

/** RGB bytes to the client's two planes: roots of linear colour with height, normals with roughness. */
export function soil(px, n) {
  const rgb = [0, 1, 2].map((k) => Float32Array.from({ length: n * n }, (_, i) => linear(px[i * 3 + k] / 255)));
  for (const v of rgb) join(v, n);
  const h = heights(rgb, n);
  const alb = Buffer.alloc(n * n * 4);
  const nrm = Buffer.alloc(n * n * 4);
  for (const [k, v] of rgb.entries()) {
    const middle = mean(v);
    for (let i = 0; i < v.length; i++)
      alb[i * 4 + k] = byte(Math.sqrt(Math.max(0, look.rgb[k] * (1 + look.contrast * (v[i] / middle - 1)))));
  }
  for (let i = 0; i < h.length; i++) {
    const x = i % n;
    const row = i - x;
    const dx = (h[row + ((x + n - 1) % n)] - h[row + ((x + 1) % n)]) * relief.slope;
    const dy = (h[(i + n * n - n) % (n * n)] - h[(i + n) % (n * n)]) * relief.slope;
    const len = Math.hypot(dx, dy, 1);
    for (const [k, v] of [dx, dy, 1].entries()) nrm[i * 4 + k] = byte(0.5 + (0.5 * v) / len);
    alb[i * 4 + 3] = byte(look.height + h[i] * relief.height);
    nrm[i * 4 + 3] = byte(look.rough + h[i] * relief.finish);
  }
  return { alb, nrm };
}

/** Halve with a box filter down to one texel, so the client uploads finished mip chains. */
export function chain(top, n) {
  const out = [top];
  for (let from = n; from > 1; from >>= 1) {
    const a = out.at(-1);
    const half = from >> 1;
    const to = new Uint8Array(half * half * 4);
    for (let i = 0; i < to.length; i++) {
      const x = (i >> 2) % half;
      const at = (2 * ((i >> 2) - x) * 2 + 2 * x) * 4 + (i & 3);
      to[i] = (a[at] + a[at + 4] + a[at + from * 4] + a[at + from * 4 + 4] + 2) >> 2;
    }
    out.push(to);
  }
  return Buffer.concat(out);
}

/** The finished chains of the earth layer. */
export function earth() {
  const fit = ['-vf', `scale=${size}:${size}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'];
  const options = { maxBuffer: 1 << 26, windowsHide: true };
  const { alb, nrm } = soil(execFileSync('ffmpeg', ['-v', 'error', '-i', picture, ...fit], options), size);
  return { alb: chain(alb, size), nrm: chain(nrm, size) };
}

if (import.meta.url === pathToFileURL(path.resolve(process.argv[1] ?? '')).href)
  for (const [map, layer] of Object.entries(earth())) {
    const file = `native/bastion/out/data/soil-fine-${map}.mips`;
    const all = readFileSync(file);
    layer.copy(all, 0);
    writeFileSync(file, all);
  }
