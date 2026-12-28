// Which vertices of a camp building work, and where its hinges are. The numbers are the web game's
// (games/bastion3d/src/legion/works-material.mjs and fort-parts.mjs), in the metres of each model.
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const ramp = (a, b, v) => ease((v - a) / (b - a));

const WEIGHTS = {
  T02: (x, y, z) =>
    +(y > 0.86 && y < 1.78 && Math.abs(x - 0.31) < 0.312 && Math.abs(z + 0.51) < 0.319) * ease((1.77 - y) / 0.3),
  R02: (x, y, z) => +(x < -0.935 && Math.abs(z - 0.17) < 0.318 && y > 0.95) * ease((1.93 - y) / 0.39),
  R03: (x, y, z) =>
    ease((4.85 - y) / 1.62) * ease((-z - 0.165) / 0.12) * ease((y - 2.19) / 0.08) * ease((x + 0.09) / 0.09),
  R05: (x, y, z) => {
    const d = Math.hypot(x + 1.1, y - 1.9);
    return +(z < -1.092 && z > -1.409 && d < 0.934 && d > 0.12 && y > 1.002);
  },
  R06: (x, y, z) => ease((y - 0.45) / 0.47) * ease((0.63 - Math.hypot(x + 0.02, z)) / 0.13),
};
/** Weighs what moves. The wheel of the grinder is torn off the masonry it shares vertices with. */
export function weigh(id, g, lists) {
  const weight = WEIGHTS[id];
  if (!weight) return;
  g.mask = g.at.map((p) => weight(...p));
  if (id !== 'R05') return;
  const twins = new Map();
  const still = (v) => {
    if (!twins.has(v)) {
      twins.set(v, g.at.length);
      for (const key of ['at', 'up', 'way', 'uv', 'ao']) g[key].push(g[key][v]);
      g.mask.push(0);
    }
    return twins.get(v);
  };
  for (const ix of lists)
    for (let i = 0; i < ix.length; i += 3) {
      const held = [0, 1, 2].filter((j) => g.mask[ix[i + j]] > 0);
      if (held.length % 3) for (const j of held) ix[i + j] = still(ix[i + j]);
    }
}

const MOUNTS = {
  D02: { actual: [3, 1.05, 2.58], grille: [0, 0.6966, 0.126] },
  D03: { actual: [1.98, 1.98, 2.46], pivot: [0.0198, 1.3899, -0.3663] },
  D05: { actual: [2.96, 3, 2.52], axle: [-0.2368, 1.1214, 0.429], payload: [-0.0207, 2.2781, -1.317] },
};
/** Triangles with two corners inside go with the part. */
function split(g, [near, far], inside) {
  const own = g.at.map((p) => +inside(...p));
  return [near, far].map((ix) => {
    const [yes, no] = [[], []];
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]];
      (own[a] + own[b] + own[c] >= 2 ? yes : no).push(a, b, c);
    }
    return { yes: Uint32Array.from(yes), no: Uint32Array.from(no) };
  });
}
function gate(g, near, far) {
  const [w, d, h] = MOUNTS.D02.actual;
  const [a, b] = split(
    g,
    [near, far],
    (x, y, z) => Math.abs(x) < 0.124 * w && y > 0.24 * h && y < 0.556 * h && z > 0.073 * d && z < 0.164 * d,
  );
  const pivot = MOUNTS.D02.grille;
  // The upper half of the bars once more, so that the raised grille still reaches down out of the arch.
  const upper = (ix) => {
    const out = [];
    for (let i = 0; i < ix.length; i += 3) {
      const three = [ix[i], ix[i + 1], ix[i + 2]];
      if (three.reduce((s, v) => s + g.at[v][1] - pivot[1], 0) > h * 0.27) out.push(...three);
    }
    return Uint32Array.from(out);
  };
  return [
    { near: a.no, far: b.no },
    { name: 'teeth', near: a.yes, far: b.yes, pivot },
    { name: 'upper', near: upper(a.yes), far: upper(b.yes), pivot },
  ];
}
function thrower(g, near, far) {
  const [w, d, h] = MOUNTS.D05.actual;
  const [a, b] = split(
    g,
    [near, far],
    (x, y, z) =>
      (y > 0.788 * h && z < -0.424 * d && Math.abs(x / w - 0.01) < 0.082) ||
      (((x / w - 0.01) / 0.122) ** 2 + ((y / h - 0.901) / 0.123) ** 2 + ((z / d + 0.439) / 0.073) ** 2 < 1 &&
        !(z / d > -0.376 && y / h < 0.885 && x / w < 0.02) &&
        y / h > 0.789),
  );
  const cord = (X, Y, Z) => Math.abs(Y + 0.87 * Z - 0.958) < 0.056 && X > 0.472 && X < 0.536;
  const [c, e] = split(g, [a.no, b.no], (x, y, z) => {
    const [X, Y, Z] = [x / w + 0.5, y / h, z / d + 0.5];
    if (cord(X, Y, Z) && Y > 0.39 && Y < 0.655 && Z < 0.62) return true;
    return Y > 0.492 && Z < 0.651 && Math.abs(X - 0.5) < 0.23 && (Y > 0.577 || Math.abs(X - 0.417) < 0.054);
  });
  // The end of the cord runs through the axle instead of being cut off under tension.
  const at = g.at.map(([x, y, z]) => {
    const [X, Y, Z] = [x / w + 0.5, y / h, z / d + 0.5];
    if (!cord(X, Y, Z) || X <= 0.478 || Y <= 0.38 || Y >= 0.55 || Z >= 0.621) return [x, y, z];
    const k = 1 - ramp(0.39, 0.55, Y);
    return [x, y + h * 0.053 * k, z + d * 0.035 * k];
  });
  return [
    { near: c.no, far: e.no },
    { name: 'arm', near: c.yes, far: e.yes, pivot: MOUNTS.D05.axle, g: { ...g, at } },
    { name: 'payload', near: a.yes, far: b.yes, pivot: MOUNTS.D05.payload },
  ];
}
/** The pieces a building is drawn in, each about its own hinge. */
export function cut(id, g, near, far) {
  if (id === 'D02') return gate(g, near, far);
  if (id === 'D05') return thrower(g, near, far);
  if (id !== 'D03') return [{ near, far }];
  const { actual, pivot } = MOUNTS.D03;
  const [a, b] = split(g, [near, far], (_x, y) => y > 0.574 * actual[2]);
  return [
    { near: a.no, far: b.no },
    { name: 'sting', near: a.yes, far: b.yes, pivot },
  ];
}
