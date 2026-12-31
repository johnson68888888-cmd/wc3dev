// Tells hair, skin, metal and gems of a sculpted head apart, point by point: by its paint and by where things hang.
import { sharp } from '../../../games/bastion3d/tools/characters/deps.mjs';
import { step } from './regal-grade.mjs';
import { spread } from './regal-mesh.mjs';

export const FLESH = 1;
const METAL = 2;
export const RUBY = 3;

/** The paint of the sculpture on its points, without the grain. */
export async function tones(body) {
  const { data, info } = await sharp(body.picture('baseColor'))
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rows = [0, 1, 2].map((c) =>
    Float32Array.from(body.u, (u, i) => {
      const x = Math.min(info.width - 1, Math.floor(u * info.width));
      const y = Math.min(info.height - 1, Math.floor(body.v[i] * info.height));
      return data[3 * (y * info.width + x) + c] / 255;
    }),
  );
  const light = rows[0].map((r, i) => 0.3 * r + 0.59 * rows[1][i] + 0.11 * rows[2][i]);
  const [calm] = spread(body, [light], 24);
  const [grain] = spread(body, [light.map((l, i) => Math.abs(l - calm[i]))], 24);
  return { near: spread(body, rows, 8), far: [...spread(body, rows, 24), grain] };
}
/** Which points belong to an earring: at each height the ones that lie foremost between its two sides. */
function hanging(body, rings) {
  const out = new Uint8Array(body.x.length);
  for (const [low, high, right, left] of rings) {
    const front = new Map();
    const mine = [];
    for (let i = 0; i < body.x.length; i++) {
      const [x, y, z] = [body.x[i], body.y[i], body.z[i]];
      if (y < low || y > high || z < right || z > left || x < 0.02) continue;
      const k = Math.floor(y / 0.002);
      front.set(k, Math.max(x, front.get(k) ?? x));
      mine.push([i, k]);
    }
    for (const [i, k] of mine) out[i] = Number(body.x[i] > front.get(k) - 0.006);
  }
  return out;
}
/** `beads(i)`: how far along the chain on her brow a point is, or nothing off it. */
function strung(body, chain) {
  const [down, over] = [chain.to[0] - chain.from[0], chain.to[1] - chain.from[1]];
  return (i) => {
    if (body.x[i] < 0.05 || body.values.broad[i] < chain.proud) return null;
    const [y, z] = [body.y[i] - chain.from[0], body.z[i] - chain.from[1]];
    const t = Math.max(0, Math.min(1.04, (y * down + z * over) / (down * down + over * over)));
    return Math.hypot(y - down * t, z - over * t) < chain.wide ? t : null;
  };
}
/** How much of every point is face, gem and gold, by its paint alone. */
function painted(body, [r, g, b, grain], { nose, low, dark, warm, grains, tall }) {
  const [faces, reds, golds] = [0, 1, 2].map(() => new Float32Array(r.length));
  for (let i = 0; i < r.length; i++) {
    if (body.y[i] < low - 0.02) continue;
    const front = Math.hypot((body.y[i] - nose[0]) / 0.034, (body.z[i] - nose[1]) / 0.03);
    faces[i] = body.x[i] > 0.035 ? step(1.15, 0.9, front) : 0;
    const high = body.y[i] > tall ? 1 : 0;
    const light = 0.3 * r[i] + 0.59 * g[i] + 0.11 * b[i];
    const noble = high * Math.max(step(...warm, (g[i] - b[i]) / r[i]), step(...grains, grain[i]));
    golds[i] = Math.max(step(...dark[high], light), noble) * (1 - faces[i]);
    reds[i] = step(0.16, 0.26, 1 - g[i] / r[i]) * (1 - faces[i]);
  }
  return { faces, reds, golds };
}
/** Shares of hair, skin, metal and gems on every point. */
export function made(body, tone, rules) {
  const [r, g] = tone;
  const beads = strung(body, rules.chain);
  const ring = hanging(body, rules.rings);
  const { faces, reds, golds } = painted(body, tone, rules);
  // Metal is of one piece: it closes its pale spots and ends at an edge.
  const [solid] = spread(body, [golds.map((v, i) => Math.max(v, ring[i]))], 10);
  const out = [0, 1, 2, 3].map(() => new Float32Array(r.length));
  for (let i = 0; i < r.length; i++) {
    const pink = 1 - g[i] / r[i];
    const red = reds[i];
    const metal = (1 - red) * step(0.36, 0.58, solid[i]);
    const skin = Math.max(step(0.034, 0.052, pink), faces[i] * step(0.03, 0.045, pink)) * (1 - red - metal);
    const bead = beads(i);
    const jewel = bead > rules.chain.drop ? RUBY : METAL;
    const shares = bead === null ? [1 - red - metal - skin, skin, metal, red] : out.map((_, k) => Number(k === jewel));
    for (const [k, share] of shares.entries()) out[k][i] = share;
  }
  return spread(body, out, 1);
}
