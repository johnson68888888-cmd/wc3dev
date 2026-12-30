// The middle line of a hand's fingers: a bow over the length that differs a little from finger to finger.
const terms = (x, u) => [1, u, u * u, x, x * u];

function solve(a, b) {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    const best = m.slice(c).reduce((w, row, i) => (Math.abs(row[c]) > Math.abs(m[w][c]) ? c + i : w), c);
    [m[c], m[best]] = [m[best], m[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = m[r][c] / m[c][c];
      for (let j = c; j <= n; j++) m[r][j] -= k * m[c][j];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

/** From points { x, u, z }: a function that says how far along its finger a point lies and how far off the middle. */
export function midline(points) {
  const n = terms(0, 0).length;
  const a = Array.from({ length: n }, () => Array(n).fill(0));
  const b = Array(n).fill(0);
  for (const { x, u, z } of points) {
    const t = terms(x, u);
    for (let i = 0; i < n; i++) {
      b[i] += t[i] * z;
      for (let j = 0; j < n; j++) a[i][j] += t[i] * t[j];
    }
  }
  const k = solve(a, b);
  const mid = (x, u) => terms(x, u).reduce((s, t, i) => s + t * k[i], 0);
  return (x, u, z) => {
    let s = 0;
    for (let i = 0; i < 16; i++) s += Math.hypot(u / 16, mid(x, (u * (i + 1)) / 16) - mid(x, (u * i) / 16));
    const slope = k[1] + 2 * k[2] * u + k[4] * x;
    const off = (z - mid(x, u)) / Math.hypot(1, slope);
    return { s: s + off * slope * 0.5, off };
  };
}
