// Packs 16 shapes of two Kenney packs (CC0) into src/assets/legion/fx/stamps.webp: red the shape, green and blue the
// same softened, from which stamps.mjs reads the thickness of a liquid.
// Usage: node tools/stamps/pack.mjs <folder with the unzipped splat/ and particle/ packs>
import { req } from '../characters/deps.mjs';

const sharp = req('sharp');
const from = process.argv[2];
const splat = (n) => `${from}/splat/PNG/Double (512px)/splat${n}.png`;
const shape = (n) => `${from}/particle/PNG/${n}.png`;
const cells = [
  ...['19', '20', '26', '30', '33', '34', '35', '10'].map(splat),
  ...['smoke_04', 'smoke_05', 'smoke_08', 'smoke_10', 'flame_02', 'twirl_03', 'scorch_03', 'dirt_03'].map(shape),
];
const CELL = 256;
const EDGE = CELL * 4;
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const out = Buffer.alloc(EDGE * EDGE * 3);
for (const [i, file] of cells.entries()) {
  const liquid = i < 8;
  const pad = liquid ? 12 : 4;
  const data = await sharp(file)
    .ensureAlpha()
    .resize(CELL - 2 * pad, CELL - 2 * pad, { fit: 'contain', background: clear })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: clear })
    .raw()
    .toBuffer();
  const cover = Buffer.alloc(CELL * CELL);
  for (let k = 0; k < cover.length; k++) cover[k] = Math.round((data[k * 4] * data[k * 4 + 3]) / 255);
  const soft = (r) =>
    sharp(cover, { raw: { width: CELL, height: CELL, channels: 1 } })
      .blur(r)
      .extractChannel(0)
      .raw()
      .toBuffer();
  const near = await soft(liquid ? 5 : 2.5);
  const far = liquid ? await soft(17) : near;
  for (let k = 0; k < cover.length; k++) {
    const o = (((i >> 2) * CELL + Math.floor(k / CELL)) * EDGE + (i % 4) * CELL + (k % CELL)) * 3;
    out[o] = cover[k];
    out[o + 1] = near[k];
    out[o + 2] = far[k];
  }
}
const file = new URL('../../src/assets/legion/fx/stamps.webp', import.meta.url);
await sharp(out, { raw: { width: EDGE, height: EDGE, channels: 3 } })
  .webp({ quality: 88, smartSubsample: true })
  .toFile(process.platform === 'win32' ? file.pathname.slice(1) : file.pathname);
