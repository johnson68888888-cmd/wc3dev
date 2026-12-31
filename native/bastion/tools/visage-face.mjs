// Lays the approved face of a queen on her sculpture. The painter and the sculptor saw her a little differently, so
// the picture is bent until lids, brows, nostrils and lips of both lie on each other. Its light is taken out first.
import { sharp } from '../../../games/bastion3d/tools/characters/deps.mjs';

const WIDE = 1320;
const UNIT = WIDE / 1000;
/**
 * crop: left, top and side of the face in the reference. view: middle (across, up) and size of the front view of the
 * sculpture, in metres, in which the left column was read. Rows: name, sculpture x and y, picture x and y, all in
 * thousandths of their view. The lips of the picture are open, so hers are
 * painted anew: how far their parting arches over the line between the corners, how high the upper and the lower one
 * are, and their colour.
 */
const LIKENESS = {
  V12: {
    crop: [1845, 255, 330],
    view: [-0.0105, 0.3045, 0.055],
    marks: [
      ['leftOut', 70, 508, 95, 385],
      ['leftIn', 280, 465, 257, 342],
      ['leftUp', 180, 452, 185, 318],
      ['leftLow', 180, 510, 180, 378],
      ['rightIn', 525, 408, 443, 290],
      ['rightOut', 740, 352, 645, 243],
      ['rightUp', 630, 345, 545, 232],
      ['rightLow', 635, 398, 560, 290],
      ['browLeftIn', 250, 330, 240, 205],
      ['browLeftOut', 80, 350, 95, 235],
      ['browRightIn', 450, 285, 388, 170],
      ['browRightOut', 620, 215, 540, 108],
      ['tip', 420, 605, 380, 378],
      ['nostrilLeft', 385, 685, 347, 445],
      ['nostrilRight', 500, 660, 413, 428],
      ['wingLeft', 345, 660, 320, 440],
      ['wingRight', 548, 640, 448, 430],
      ['lipLeft', 325, 855, 313, 633],
      ['lipRight', 620, 790, 535, 577],
      ['lipTop', 470, 745, 425, 503],
      ['lipLow', 470, 908, 430, 645],
      ['jawLeft', 130, 900, 200, 790],
      ['jawRight', 830, 760, 690, 700],
      ['hair', 90, 150, 95, 100],
    ],
    lips: [18, 58, 90, [158, 62, 62]],
  },
  V13: {
    crop: [1840, 265, 330],
    view: [-0.0065, 0.3175, 0.055],
    marks: [
      ['leftOut', 100, 600, 140, 388],
      ['leftIn', 335, 545, 318, 345],
      ['leftUp', 215, 520, 235, 325],
      ['leftLow', 200, 608, 225, 388],
      ['rightIn', 575, 515, 503, 298],
      ['rightOut', 810, 440, 698, 255],
      ['rightUp', 700, 415, 600, 238],
      ['rightLow', 710, 502, 610, 290],
      ['browLeftIn', 310, 415, 300, 220],
      ['browLeftOut', 125, 415, 160, 240],
      ['browRightIn', 510, 380, 445, 185],
      ['browRightOut', 690, 300, 620, 130],
      ['nostrilLeft', 435, 775, 407, 450],
      ['nostrilRight', 540, 745, 470, 430],
      ['lipLeft', 385, 965, 375, 633],
      ['lipRight', 690, 890, 597, 578],
      ['lipTop', 540, 873, 480, 508],
      ['lipLow', 549, 1012, 450, 643],
    ],
    lips: [8, 48, 88, [134, 30, 38]],
  },
};

/** Solves a small dense system for the right sides behind its square. */
function solve(rows) {
  const n = rows.length;
  for (let i = 0; i < n; i++) {
    const rest = rows.slice(i).map((row) => Math.abs(row[i]));
    const best = i + rest.indexOf(Math.max(...rest));
    [rows[i], rows[best]] = [rows[best], rows[i]];
    for (const row of rows) {
      if (row === rows[i]) continue;
      const k = row[i] / rows[i][i];
      for (let c = i; c < row.length; c++) row[c] -= k * rows[i][c];
    }
  }
  return rows.map((row, i) => row.slice(n).map((v) => v / row[i]));
}
const pull = (d) => (d < 1e-12 ? 0 : d * Math.log(d));
/** The smoothest bend of a plane that carries each `from` to its `to`. */
function bend(from, to) {
  const n = from.length;
  const rows = from.map((p, i) => [
    ...from.map((q) => pull((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2)),
    ...[1, p[0], p[1]],
    ...to[i],
  ]);
  for (const k of [() => 1, (p) => p[0], (p) => p[1]]) rows.push([...from.map(k), 0, 0, 0, 0, 0]);
  const w = solve(rows);
  return (x, y) => {
    const out = [0, 1].map((k) => w[n][k] + w[n + 1][k] * x + w[n + 2][k] * y);
    for (let i = 0; i < n; i++) {
      const g = pull((x - from[i][0]) ** 2 + (y - from[i][1]) ** 2);
      out[0] += w[i][0] * g;
      out[1] += w[i][1] * g;
    }
    return out;
  };
}
const step = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const TERMS = (x, y) => [1, x, y, x * x, x * y, y * y];
/** The light on the skin of the picture: a soft surface through all that is plain skin. */
function lit(data) {
  const plain = [];
  for (let y = 40; y < 830; y += 8)
    for (let x = 110; x < 690; x += 8) {
      const i = 3 * (Math.round(y * UNIT) * WIDE + Math.round(x * UNIT));
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      if (r > 150 && r - g < 40 && r - b < 45 && r >= g)
        plain.push([x / 500 - 1, y / 500 - 1, Math.log(r), Math.log(g), Math.log(b)]);
    }
  let use = plain;
  let sides;
  for (let round = 0; round < 4; round++) {
    const rows = TERMS(0, 0).map((_, i) =>
      [...TERMS(0, 0).keys(), 'r', 'g', 'b'].map((j) =>
        use.reduce((s, p) => {
          const t = TERMS(p[0], p[1]);
          return s + t[i] * (typeof j === 'number' ? t[j] : p[2 + 'rgb'.indexOf(j)]);
        }, 0),
      ),
    );
    sides = solve(rows);
    use = plain.filter((p) => Math.abs(p[3] - TERMS(p[0], p[1]).reduce((s, t, i) => s + t * sides[i][1], 0)) < 0.09);
  }
  return (x, y) => {
    const t = TERMS(x / 500 - 1, y / 500 - 1);
    return [0, 1, 2].map((c) => Math.exp(t.reduce((s, v, i) => s + v * sides[i][c], 0)));
  };
}
/** Skin, as light as the painter left it. */
const SKIN = [240, 226, 221];
/** How sure a place belongs to one of the ovals: [x, y, half width, half height, turn]. */
function within(ovals, x, y) {
  let best = 0;
  for (const [cx, cy, a, b, turn] of ovals) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const p = ((x - cx) * c + (y - cy) * s) / a;
    const q = (-(x - cx) * s + (y - cy) * c) / b;
    best = Math.max(best, 1 - step(0.7, 1.08, Math.hypot(p, q)));
  }
  return best;
}
const oval = (a, b, wide, high, up = 0) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - up * long];
  return [...middle, long * wide, long * high, Math.atan2(b[1] - a[1], b[0] - a[0])];
};
/** Two closed lips between their corners, in thousandths of the front view. */
function lipstick([ax, ay], [bx, by], [arch, up, low, tone]) {
  const long = Math.hypot(bx - ax, by - ay);
  const [c, s] = [(bx - ax) / long, (by - ay) / long];
  return (x, y) => {
    const t = ((x - ax) * c + (y - ay) * s) / long;
    if (t <= 0 || t >= 1) return { share: 0 };
    const swell = 4 * t * (1 - t);
    const off = -(x - ax) * s + (y - ay) * c + arch * swell - 3 * Math.exp(-(((t - 0.5) / 0.07) ** 2));
    const bow = 0.1 * Math.exp(-(((t - 0.5) / 0.055) ** 2));
    const high = off < 0 ? up * (swell ** 0.72 - bow) : low * swell ** 0.8;
    const deep = Math.abs(off) / Math.max(high, 1);
    const share = step(1.06, 0.84, deep) * step(0, 0.03, swell);
    // Fine creases run across them and fade towards the rim.
    const crease = Math.sin(t * 95 + 2.2 * Math.sin(t * 23)) * 0.5 + Math.sin(t * 171 + 1.3) * 0.3;
    const full = off < 0 ? 0.86 : 1.04 + 0.1 * Math.exp(-(((deep - 0.45) / 0.3) ** 2));
    const shine = full * (1 + 0.05 * crease * (1 - deep)) * (1 - 0.2 * deep ** 3);
    const line = 0.88 * Math.exp(-((off / 4.2) ** 2)) * step(0, 0.3, swell) + 0.25 * Math.exp(-((off / 11) ** 2));
    return { share, colour: tone.map((v, k) => v * shine + ([46, 8, 11][k] - v * shine) * Math.min(1, line)) };
  };
}
/** The crop of the approved picture, sharpened, and a soft copy. */
async function painted(id, [left, top, side]) {
  const sharpened = await sharp(`art/calamity/${id}/reference.jpeg`)
    .extract({ left, top, width: side, height: side })
    .resize(WIDE, WIDE, { kernel: 'lanczos3' })
    .sharpen({ sigma: 2.6, m1: 0.4, m2: 2.2, x1: 1.5, y2: 26, y3: 26 })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer();
  const raw = { raw: { width: WIDE, height: WIDE, channels: 3 } };
  return [sharpened, await sharp(sharpened, raw).blur(12).raw().toBuffer()];
}
function pixel(data, x, y) {
  const [p, q] = [x, y].map((t) => Math.max(0, Math.min(WIDE - 2, t * UNIT)));
  const [i, j, u, v] = [p | 0, q | 0, p % 1, q % 1];
  return [0, 1, 2].map((c) => {
    const t = (a, b) => data[3 * ((j + b) * WIDE + i + a) + c];
    return (t(0, 0) * (1 - u) + t(1, 0) * u) * (1 - v) + (t(0, 1) * (1 - u) + t(1, 1) * u) * v;
  });
}
/** Where the picture shows eyes, brows and nostrils, without the strands and the shade that lie over them. */
function areas(to) {
  const eyes = [oval(to.leftOut, to.leftIn, 0.8, 0.58, 0.1), oval(to.rightIn, to.rightOut, 0.78, 0.52, 0.1)];
  const brows = [
    oval(to.browLeftOut, to.browLeftIn, 0.72, 0.3, -0.02),
    oval(to.browRightIn, to.browRightOut, 0.72, 0.28, 0.05),
  ];
  const nose = [oval(to.nostrilLeft, to.nostrilRight, 1.25, 0.62)];
  // Beyond the inner corners lies only the shade of the nose.
  const bridge = (x) =>
    1 - step(to.leftIn[0] + 4, to.leftIn[0] + 34, x) * step(to.rightIn[0] - 4, to.rightIn[0] - 34, x);
  // Strands of painted hair cross the outer ends of brows and eyes. The sculpture has its own.
  const ends = [
    [to.browLeftOut, to.leftOut, 1],
    [to.browRightOut, to.rightOut, -1],
  ];
  const free = (x, y) =>
    ends.reduce((s, [a, b, side]) => {
      const edge = a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
      return s * step(-6, 8, side * (x - edge));
    }, 1);
  return (x, y) => {
    const open = free(x, y);
    return [within(eyes, x, y) * bridge(x) * open, within(brows, x, y) * open, within(nose, x, y)];
  };
}
/** `at(z, y)` in metres of the sculpture: colour, how much of it counts, and whether it is a wet eye or a lip. */
export async function likeness(id) {
  const { crop, view, marks, lips } = LIKENESS[id];
  const [data, soft] = await painted(id, crop);
  const light = lit(data);
  const to = Object.fromEntries(marks.map(([name, , , x, y]) => [name, [x, y]]));
  const from = Object.fromEntries(marks.map(([name, x, y]) => [name, [x, y]]));
  const warp = bend(
    marks.map((m) => [m[1] / 500 - 1, m[2] / 500 - 1]),
    marks.map((m) => [m[3], m[4]]),
  );
  const lids = [oval(from.leftOut, from.leftIn, 0.5, 0.17), oval(from.rightIn, from.rightOut, 0.5, 0.17)];
  const spots = areas(to);
  const mouth = lipstick(from.lipLeft, from.lipRight, lips);
  return (z, y) => {
    const px = ((-z - view[0]) / view[2]) * 1000 + 500;
    const py = ((view[1] - y) / view[2]) * 1000 + 500;
    const lip = mouth(px, py);
    if (lip.share > 0) return { colour: lip.colour, share: lip.share, wet: 0, lip: lip.share };
    const [x, h] = warp(px / 500 - 1, py / 500 - 1);
    const [eye, brow, nose] = spots(x, h);
    if (Math.max(eye, brow, nose) <= 0) return null;
    const own = pixel(data, x, h);
    const bright = light(x, h);
    const dark = own[1] / bright[1];
    const [r, g] = pixel(soft, x, h);
    // Shade that is neither make-up nor a line belongs to the light of the picture.
    const paint = Math.max(step(0.1, 0.2, 1 - g / r), step(0.5, 0.3, dark));
    const share = Math.max(eye * paint, brow * step(0.88, 0.66, dark), 0.8 * nose * step(0.55, 0.3, dark));
    const wet = within(lids, px, py);
    const warm = nose > 0.1 ? [1, 0.72, 0.72] : [1, 1, 1];
    const colour = own.map((v, c) => SKIN[c] * warm[c] * Math.min(1.04, v / bright[c]));
    return { colour, share: Math.max(share, wet), wet, lip: 0 };
  };
}
