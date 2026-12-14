// CPU model sheets without a browser or GPU: each model of a game's shot list (`SHOT_MODELS`) posed and drawn by
// @wc3dev/figure previewFigure from 4 sides plus its listed poses, and at RTS camera size, into one PNG per model.
// Usage: npm run shots -- [--game bastion3d] [--out shots/cpu] [--only lichking,ghoul]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { deflateSync } from 'node:zlib';
import { type PreviewView, previewFigure } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';

/** A shot list's model (games/<game>/src/dev/shot-list.ts ShotModel). */
interface ShotModel {
  name: string;
  geo: Parameters<typeof previewFigure>[0];
  piv: readonly Vec3[];
  poses: Record<string, Parameters<typeof previewFigure>[2]>;
  span?: number;
}

const { values: o } = parseArgs({
  options: {
    game: { type: 'string', default: 'bastion3d' },
    out: { type: 'string', default: 'shots/cpu' },
    only: { type: 'string' },
  },
});
const list = pathToFileURL(path.resolve(`games/${o.game}/src/dev/shot-list.ts`)).href;
const { SHOT_MODELS } = (await import(list)) as { SHOT_MODELS: readonly ShotModel[] };
const only = o.only?.split(',');

const CELL = 320;
const SIDES = [
  ['front', 0],
  ['34', 0.65],
  ['side', Math.PI / 2],
  ['back', Math.PI],
] as const;

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, tail]);
}
/** 8-bit RGBA PNG. */
function png(rgba: Uint8ClampedArray, w: number, h: number): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array())]);
}

/** Copies a w-wide tile into the sheet (sw wide) at x0, y0, scaled up by `up` (nearest). */
function blit(sheet: Uint8ClampedArray, sw: number, tile: Uint8ClampedArray, w: number, x0: number, up = 1): void {
  const h = tile.length / 4 / w;
  for (let y = 0; y < h * up; y++)
    for (let x = 0; x < w * up; x++) {
      const s = (Math.floor(y / up) * w + Math.floor(x / up)) * 4;
      sheet.set(tile.subarray(s, s + 4), (y * sw + x0 + x) * 4);
    }
}

function sheet(m: ShotModel): Buffer {
  const poses = Object.entries(m.poses);
  const span = m.span ?? 2.4;
  const at: Vec3 = [0, span / 2 - 0.1, 0];
  const view = (yaw: number, w = CELL): PreviewView => ({ w, h: w, yaw, pitch: 0.12, span, at });
  const cells = [
    ...SIDES.map(([, yaw]) => previewFigure(m.geo, m.piv, poses[0][1], view(yaw))),
    ...poses.slice(1).map(([, p]) => previewFigure(m.geo, m.piv, p, view(0.65))),
  ];
  const cols = cells.length + 1;
  const out = new Uint8ClampedArray(cols * CELL * CELL * 4);
  for (const [i, c] of cells.entries()) blit(out, cols * CELL, c, CELL, i * CELL);
  // RTS distance: the figure is ~40 px tall on a 1080p screen at the default camera; drawn 4x up
  const rts = { ...view(0.4, CELL / 4), pitch: 0.95, ss: 4 };
  blit(out, cols * CELL, previewFigure(m.geo, m.piv, poses[0][1], rts), CELL / 4, cells.length * CELL, 4);
  return png(out, cols * CELL, CELL);
}

mkdirSync(o.out, { recursive: true });
for (const m of SHOT_MODELS) {
  if (only && !only.includes(m.name)) continue;
  const file = path.join(o.out, `${m.name}.png`);
  writeFileSync(file, sheet(m));
  console.log(`${file}: ${['front', '3/4', 'side', 'back', ...Object.keys(m.poses).slice(1), 'rts'].join(' | ')}`);
}
