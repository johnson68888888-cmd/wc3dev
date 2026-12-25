// Cuts icon stills from the reference paintings under art/ into an atlas, both sizes: the grey studio ground is lifted
// out and a dark glow put behind, as the other building icons have. Run from the repository root with GLTF_TOOLS set
// (tools/sky/README.md): node games/bastion3d/tools/still-atlas.mjs [mech|machines|retinue|mages|spires|colony]. Order:
// hud/icons/stills.ts.
import fs from 'node:fs';
import { createRequire } from 'node:module';

const sharp = createRequire(`${process.env.GLTF_TOOLS.replaceAll('\\', '/')}/x.js`)('sharp');
const OUT = 'games/bastion3d/src/assets/icons/';
const WORK = 1152;
const WHOLE = [0, 0, 1];
const BLUE = ['#2b527f', '#0b1424'];
const VIOLET = ['#46306e', '#120c1e'];
const RED = ['#54202a', '#160a0d'];
const ids = (list, dir) => list.split(' ').map((id) => [id, `art/${dir}/${id}`]);
/** Atlas: columns, glow, paintings in order, and the square cut from some (left, top, side as shares). */
const SHEETS = {
  mech: { cols: 4, glow: BLUE, from: ids('P01 P02 P03 P04 P05 P06 T01 T02 T03 T07 T04 T05 T06 T08 T09 T10', 'sky') },
  machines: {
    cols: 5,
    glow: BLUE,
    from: ids('U01 U02 U03 U04 U05 U06 U07 U08 J2 J3', 'sky'),
    cut: {
      U01: [0.26, 0, 0.48],
      U02: [0.3, 0.32, 0.5],
      U03: [0.02, 0.04, 0.5],
      U04: [0.1, 0, 0.8],
      U05: [0.18, 0, 0.72],
      U06: [0.26, 0, 0.48],
      U07: [0.24, 0, 0.5],
      U08: [0, 0.22, 0.5],
      J2: [0.32, 0.12, 0.46],
      J3: [0.3, 0.14, 0.44],
    },
  },
  retinue: {
    cols: 4,
    glow: RED,
    from: [...ids('R21 R22 R25 C23', 'calamity'), ...ids('H01 H02 H03 H04', 'legion')],
    cut: {
      ...{ H01: [0.27, 0, 0.46], H02: [0, 0.1, 0.62], H03: [0.02, 0, 0.6], H04: [0.2, 0, 0.6] },
      R21: [0.25, 0, 0.5],
      R22: [0.27, 0, 0.46],
      R25: [0.34, 0.19, 0.32],
    },
  },
  mages: {
    cols: 5,
    glow: VIOLET,
    from: ids('U01 U02 U03 U04 U05 U06 E01S E02R E03R E04R E05R F1 S03A S07', 'arcane'),
    cut: {
      ...{ U01: [0.28, 0, 0.44], U02: [0.3, 0, 0.42], U03: [0.27, 0, 0.44], U04: [0.31, 0, 0.4] },
      ...{ U05: [0.23, 0, 0.54], U06: [0.29, 0, 0.42], E01S: [0.24, 0.02, 0.5], E02R: [0.25, 0, 0.48] },
      ...{ E03R: [0.14, 0.01, 0.7], E04R: [0.26, 0, 0.46], E05R: [0.27, 0, 0.46], F1: [0.26, 0, 0.5] },
      ...{ S03A: [0.25, 0, 0.5], S07: [0.27, 0, 0.46] },
    },
  },
  spires: { cols: 4, glow: VIOLET, from: ids('T01 T04 T03 T02 T05 T06 T07', 'arcane') },
  colony: {
    cols: 8,
    glow: RED,
    from: [
      ...'S01 S03 S05 B01 B02 B03 B04 B05 B06 E01 E03 E05 F01 F03 F05 F07'
        .split(' ')
        .map((id) => [id, `games/bastion3d/src/assets/legion/${id}.jpg`]),
      ...ids('R01 R02 R03 R04 R05 R06 T01 T02 T03 T04 T05 D01 D02 D03 D04 D05', 'legion'),
    ],
  },
};

/** Marks the studio ground: what joins the border, and shut-in patches of the same grey. */
function groundOf(px, n) {
  const at = (i, c) => px[i * 3 + c];
  const corner = [0, 1, 2].map((c) => (at(0, c) + at(n - 1, c) + at(n * (n - 1), c) + at(n * n - 1, c)) / 4);
  const off = (i) => Math.max(...[0, 1, 2].map((c) => Math.abs(at(i, c) - corner[c])));
  const hue = (i) => Math.max(at(i, 0), at(i, 1), at(i, 2)) - Math.min(at(i, 0), at(i, 1), at(i, 2));
  const warm = Math.max(...corner) - Math.min(...corner) + 9;
  const out = new Uint8Array(n * n);
  const like = (i, reach) => !out[i] && off(i) <= reach && hue(i) <= warm;
  const beside = (i) => [i % n ? i - 1 : -1, (i + 1) % n ? i + 1 : -1, i - n, i + n].filter((j) => j >= 0 && j < n * n);
  const flood = (start, reach, step) => {
    const found = [];
    const stack = start.filter((i) => like(i, reach));
    for (const i of stack) out[i] = 1;
    while (stack.length) {
      const i = stack.pop();
      found.push(i);
      for (const j of beside(i)) {
        if (!like(j, reach) || Math.abs(at(i, 1) - at(j, 1)) > step) continue;
        out[j] = 1;
        stack.push(j);
      }
    }
    return found;
  };
  const edge = [];
  for (let k = 0; k < n; k++) edge.push(k, n * (n - 1) + k, k * n, k * n + n - 1);
  flood(edge, 62, 7);
  for (let i = 0; i < n * n; i += 7) {
    if (out[i] || off(i) > 9) continue;
    const patch = flood([i], 14, 4);
    if (patch.length < n * n * 0.0015) for (const j of patch) out[j] = 0;
  }
  return out;
}

async function tile([id, source], sheet) {
  const file = fs.statSync(source).isDirectory()
    ? `${source}/${fs.readdirSync(source).find((f) => f.startsWith('reference'))}`
    : source;
  const image = sharp(file).flatten({ background: '#777777' }).toColourspace('srgb');
  const { width, height } = await sharp(file).metadata();
  const side = Math.min(width, height);
  const { data } = await image
    .resize(WORK, WORK, { fit: 'contain', background: '#777777' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ground = groundOf(data, WORK);
  const mask = Buffer.from(ground.map((g) => (g ? 0 : 255)));
  const alpha = await sharp(mask, { raw: { width: WORK, height: WORK, channels: 1 } })
    .blur(1.2)
    .linear(1.6, -110)
    .toColourspace('b-w')
    .raw()
    .toBuffer();
  const body = await sharp(data, { raw: { width: WORK, height: WORK, channels: 3 } })
    .joinChannel(alpha, { raw: { width: WORK, height: WORK, channels: 1 } })
    .png()
    .toBuffer();
  const [x, y, s] = (sheet.cut?.[id] ?? WHOLE).map((v) => Math.round(v * WORK));
  const [lit, dark] = sheet.glow;
  const stops = `<stop offset="0" stop-color="${lit}"/><stop offset="1" stop-color="${dark}"/>`;
  const defs = `<defs><radialGradient id="g" cy="0.45" r="0.72">${stops}</radialGradient></defs>`;
  const glow = `<svg width="${s}" height="${s}">${defs}<rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  const cut = await sharp(body).extract({ left: x, top: y, width: s, height: s }).png().toBuffer();
  if (side < 288) throw Error(`${id} is too small`);
  return sharp(Buffer.from(glow))
    .composite([{ input: cut }])
    .png()
    .toBuffer();
}

for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SHEETS)) {
  const sheet = SHEETS[name];
  const tiles = await Promise.all(sheet.from.map((f) => tile(f, sheet)));
  for (const [size, folder] of [
    [288, '2x/'],
    [144, ''],
  ]) {
    const layers = await Promise.all(
      tiles.map(async (input, i) => ({
        input: await sharp(input).resize(size, size, { kernel: 'lanczos3' }).toBuffer(),
        left: (i % sheet.cols) * size,
        top: Math.floor(i / sheet.cols) * size,
      })),
    );
    const [width, height] = [sheet.cols * size, Math.ceil(tiles.length / sheet.cols) * size];
    await sharp({ create: { width, height, channels: 3, background: '#000' } })
      .composite(layers)
      .webp({ quality: 88, effort: 6 })
      .toFile(`${OUT}${folder}${name}.webp`);
  }
}
