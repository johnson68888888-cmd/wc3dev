// Shared by the calamities' motions written as rows of [second, pose, how it gets there]: the pose at any second.
const EASE = {
  line: (u) => u,
  /** Gathers and lets go: a blow. */
  in: (u) => u ** 3,
  out: (u) => 1 - (1 - u) ** 3,
  io: (u) => u * u * (3 - 2 * u),
  /** Past the mark and back. */
  over: (u) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2,
};
export const mixed = (a, b, u) => {
  if (a === b) return a;
  if (typeof a === 'number') return a + (b - a) * u;
  if (Array.isArray(a)) return a.map((v, i) => v + (b[i] - v) * u);
  return Object.fromEntries(Object.keys(a).map((k) => [k, mixed(a[k], b[k], u)]));
};
export function between(rows, t) {
  const i = rows.findIndex(([at]) => at > t);
  if (i < 0) return rows.at(-1)[1];
  const [[t0, a], [t1, b, how = 'io']] = [rows[i - 1], rows[i]];
  return mixed(a, b, EASE[how]((t - t0) / (t1 - t0)));
}
