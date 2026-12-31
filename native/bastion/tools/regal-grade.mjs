// What the calamities are made of. Tripo's delit paint is grey and even; the approved pictures are black iron, old
// gold, velvet and silk. Each texel is told by its paint, takes its depth from the sculpture, and gets the ramp, the
// gloss and the metal of its stuff.
const hex = (s) => s.split(' ').map((c) => [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16) / 255));
export const stuff = (ramp, from, to, keep, rough, metal, more) => ({
  ...{ ramp: hex(ramp), from, to, keep, rough, metal, edge: 0.13, fold: 0.17, deep: 0.42, red: 0 },
  ...more,
});
/**
 * ramp: dark to light. from…to: the brightness of the paint that spans it. keep: how much of the paint stays.
 * red: how far the red alone tells the brightness, for dark reds are bright paint. rough: in the hollows and on the
 * edges. edge, fold, deep: what fine relief, broad relief and shade do to the depth.
 */
const GOLD = stuff('#1a0c05 #6b4115 #b98534 #e9c67a #fff0c4', 0.12, 0.72, 0.2, [0.55, 0.24], 1, { edge: 0.2 });
const VELVET = stuff('#170206 #4a0610 #8a0f1c #bb2230 #d95a58', 0.08, 0.62, 0.25, [0.86, 0.6], 0, {
  red: 1,
  deep: 0.3,
});
const BRONZE = stuff('#120a06 #4a2f18 #8f6637 #c79c62 #efd6a3', 0.12, 0.7, 0.25, [0.52, 0.28], 0.9, { edge: 0.2 });
const LEATHER = stuff('#07050a #221330 #4d2c68 #7d53a0 #b48fd0', 0.1, 0.52, 0.3, [0.62, 0.42], 0.1);
const SILK = stuff('#6b4d50 #b59a94 #e0d1c7 #f6ede2 #fffcf4', 0.35, 0.86, 0.3, [0.66, 0.36], 0, { deep: 0.55 });

export const step = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Each picks shares of the stuffs of one body from its paint (red, green, blue, brightness) and relief (fine, broad).
const EMPEROR = {
  stuffs: [
    stuff('#040303 #0e0b0d #1f1a1c #3c3433 #675a50', 0.03, 0.3, 0.12, [0.85, 0.52], 0.05, { fold: 0.26 }),
    stuff('#140f09 #4b3f2a #8d7a55 #c6b387 #efe3bd', 0.15, 0.66, 0.35, [0.68, 0.36], 0.35, { edge: 0.2, deep: 0.6 }),
    GOLD,
    VELVET,
    stuff('#4a4038 #9a8d7e #d6ccbd #f3ede2 #ffffff', 0.4, 0.95, 0.4, [0.6, 0.4], 0),
  ],
  pick(r, g, b, l, w) {
    const red = step(0.3, 0.5, (r - Math.max(g, b)) / Math.max(r, 0.08)) * step(0.08, 0.17, r);
    const face = step(0.7, 0.82, l);
    const cloth = 1 - step(0.17, 0.27, l);
    const gilt = step(0.2, 0.34, (r - b) / Math.max(r, 0.05)) * step(0.32, 0.46, l);
    w[3] = red;
    w[4] = (1 - red) * face;
    w[0] = (1 - red) * (1 - face) * cloth;
    w[2] = (1 - red) * (1 - face) * (1 - cloth) * gilt;
    w[1] = (1 - red) * (1 - face) * (1 - cloth) * (1 - gilt);
  },
};
const FALLEN = {
  stuffs: [
    stuff('#030305 #0c0c12 #1d1e28 #3f4150 #8a8c9c', 0.1, 0.4, 0.1, [0.5, 0.2], 0.75, { edge: 0.2, fold: 0.22 }),
    BRONZE,
    LEATHER,
    stuff('#1c0736 #5a1fb0 #9a4df0 #d3a0ff #ffffff', 0.15, 0.7, 0.4, [0.2, 0.12], 0),
  ],
  pick(r, g, b, l, w, fine, broad) {
    const violet = step(0.015, 0.07, (r + b) / 2 - g);
    const stone = violet * step(0.22, 0.36, b - g);
    // The rims of his plates are bronze, and the paint shows it only where it is widest.
    const rim = step(0.45, 0.85, 0.5 * fine + 0.75 * broad) * step(0.16, 0.24, l) * 0.55;
    const warm = Math.max(step(0.07, 0.15, r - b) * step(0.22, 0.34, l), rim) * (1 - violet);
    w[3] = stone;
    w[2] = violet * (1 - step(0.22, 0.36, b - g));
    w[1] = warm;
    w[0] = Math.max(0, 1 - violet - warm);
  },
};
const WIDOW = {
  stuffs: [
    SILK,
    stuff('#180106 #4c0410 #8c0a18 #bd1826 #e2524c', 0.1, 0.86, 0.22, [0.74, 0.44], 0, {
      fold: 0.2,
      deep: 0.36,
      red: 1,
    }),
    stuff('#2b2428 #6f6569 #b0a7a6 #e6dfda #ffffff', 0.25, 0.8, 0.3, [0.48, 0.22], 0.85, { edge: 0.22 }),
    stuff('#080406 #1e0d12 #41222a #75494e #b58a86', 0.05, 0.4, 0.35, [0.6, 0.36], 0.1),
  ],
  pick(r, g, b, l, w, fine) {
    const red = step(0.2, 0.44, (r - Math.max(g, b)) / Math.max(r, 0.08)) * step(0.05, 0.16, r - g);
    const dark = (1 - red) * (1 - step(0.2, 0.34, l));
    const lace = (1 - red) * (1 - dark) * (1 - step(0.55, 0.68, l)) * step(0, 0.5, fine);
    w[1] = red;
    w[3] = dark;
    w[2] = lace;
    w[0] = Math.max(0, 1 - red - dark - lace);
  },
};
const GOD = {
  stuffs: [
    stuff('#23252c #6a6f7b #aeb4bd #e3e6e8 #ffffff', 0.25, 0.8, 0.3, [0.5, 0.2], 0.55, { edge: 0.18, deep: 0.6 }),
    stuff('#030a18 #0b2a5c #1c57a6 #4a90dc #b5dcff', 0.12, 0.6, 0.25, [0.42, 0.2], 0.55),
    GOLD,
    stuff('#1c140f #5c4c3c #a08d74 #d8c9ab #fff6de', 0.2, 0.75, 0.35, [0.74, 0.44], 0.05, { edge: 0.18, deep: 0.62 }),
    stuff('#120203 #430a0c #8a1a18 #c03a2c #ee7a58', 0.08, 0.7, 0.25, [0.5, 0.28], 0, { red: 1, deep: 0.3 }),
    stuff('#040405 #121317 #2b2d33 #55585f #9ea2a8', 0.05, 0.4, 0.2, [0.5, 0.26], 0.8),
  ],
  pick(r, g, b, l, w) {
    const s = 1 / Math.max(Math.max(r, g, b), 0.08);
    const blue = step(0.12, 0.3, (b - r) * s);
    const red = step(0.24, 0.42, (r - Math.max(g, b)) * s);
    const gilt = step(0.26, 0.42, (r - b) * s) * (1 - red) * step(0.26, 0.4, l);
    const rest = Math.max(0, 1 - blue - red - gilt);
    const dark = 1 - step(0.2, 0.36, l);
    const bone = step(0.05, 0.13, (r - b) * s);
    w[1] = blue;
    w[4] = red;
    w[2] = gilt;
    w[5] = rest * dark;
    w[3] = rest * (1 - dark) * bone;
    w[0] = rest * (1 - dark) * (1 - bone);
  },
};
const MATRIARCH = {
  stuffs: [
    stuff('#050304 #150d0e #2f2021 #5e4541 #a08072', 0.06, 0.36, 0.2, [0.56, 0.24], 0.35, { edge: 0.2, fold: 0.24 }),
    stuff('#24150d #7a5b41 #bf9f78 #ead4ae #fff8e6', 0.3, 0.85, 0.3, [0.62, 0.34], 0, { edge: 0.18 }),
    stuff('#1a0203 #4a0508 #7c0c0f #a51f17 #d4583a', 0.05, 0.75, 0.25, [0.42, 0.2], 0, { red: 1, deep: 0.12 }),
  ],
  pick(r, g, b, l, w) {
    const red = step(0.36, 0.6, (r - Math.max(g, b)) / Math.max(r, 0.08)) * step(0.08, 0.2, r);
    const bone = (1 - red) * step(0.3, 0.44, l);
    w[2] = red;
    w[1] = bone;
    w[0] = 1 - red - bone;
  },
};
const MADE_OF = { K24: EMPEROR, M33: MATRIARCH, N01: FALLEN, N02: FALLEN, R01: GOD, V12: WIDOW, V13: WIDOW };

/** Repaints `paint` and `orm` in place: open sky, roughness, metal. */
export function grade(key, paint, orm, sculpted) {
  laidOn(MADE_OF[key], paint, orm, sculpted);
}
/** The same with given stuffs. `pick` hears last which texel it is. */
export function laidOn({ stuffs, pick }, paint, orm, { shade, fine, broad, filled }) {
  const w = new Float32Array(stuffs.length);
  for (let i = 0; i < filled.length; i++) {
    if (!filled[i]) continue;
    const [r, g, b] = [paint[3 * i] / 255, paint[3 * i + 1] / 255, paint[3 * i + 2] / 255];
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    const [f, h, sky] = [fine[i] / 127, broad[i] / 127, shade[i] / 255];
    pick(r, g, b, l, w, f, h, i);
    let [x, y, z, rough, metal] = [0, 0, 0, 0, 0];
    for (let k = 0; k < stuffs.length; k++) {
      const part = w[k];
      if (part <= 0) continue;
      const s = stuffs[k];
      const depth = (l + s.red * (r - l) - s.from) / (s.to - s.from) + s.edge * f + s.fold * h - s.deep * (1 - sky);
      const at = Math.max(0, Math.min(0.9999, depth)) * (s.ramp.length - 1);
      const [a, c] = [s.ramp[at | 0], s.ramp[(at | 0) + 1]];
      const t = at - (at | 0);
      const own = s.keep * (0.7 + 0.3 * sky + 0.14 * f + 0.14 * h);
      const share = part * (1 - s.keep);
      x += share * (a[0] + (c[0] - a[0]) * t) + part * own * r;
      y += share * (a[1] + (c[1] - a[1]) * t) + part * own * g;
      z += share * (a[2] + (c[2] - a[2]) * t) + part * own * b;
      // Hands and weather polish what stands out.
      const worn = Math.max(0, Math.min(1, 0.5 + 0.3 * f + 0.35 * h));
      rough += part * (s.rough[0] + (s.rough[1] - s.rough[0]) * worn);
      metal += part * s.metal;
    }
    paint[3 * i] = Math.min(255, 255 * x);
    paint[3 * i + 1] = Math.min(255, 255 * y);
    paint[3 * i + 2] = Math.min(255, 255 * z);
    orm[3 * i] = 255 * Math.min(1, sky * (0.86 + 0.14 * Math.min(1, 1 + h)));
    // A little of the painted gloss survives as variety.
    orm[3 * i + 1] = Math.min(255, 255 * rough * 0.8 + orm[3 * i + 1] * rough * 0.3);
    orm[3 * i + 2] = 255 * metal;
  }
}
