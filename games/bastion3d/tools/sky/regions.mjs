// Shapes to cut a model with, as functions of a point: negative inside, positive outside, about the distance to the
// surface. Units and axes of the delivered mesh: +X ahead, +Y up, +Z to its right.
const ALL = Number.POSITIVE_INFINITY;
/** An axis-aligned box; a side left out is open. */
export const box =
  ({ x = [-ALL, ALL], y = [-ALL, ALL], z = [-ALL, ALL] }) =>
  (p) =>
    Math.max(x[0] - p[0], p[0] - x[1], y[0] - p[1], p[1] - y[1], z[0] - p[2], p[2] - z[1]);
/** A tube along `axis` through the point `at` (its two other coordinates), from radius `r0` to `r`. */
export const tube =
  (axis, at, r, [from, to] = [-ALL, ALL], r0 = -1) =>
  (p) => {
    const [a, b] = axis === 0 ? [1, 2] : axis === 1 ? [0, 2] : [0, 1];
    const d = Math.hypot(p[a] - at[0], p[b] - at[1]);
    return Math.max(d - r, r0 - d, from - p[axis], p[axis] - to);
  };
export const ball = (at, r) => (p) => Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]) - r;
/** Above the line y = y0 + slope * x. */
export const above = (y0, slope) => (p) => y0 + slope * p[0] - p[1];
/** Within `half` radians of heading `angle` round the upright axis through (x, z). */
export const wedge = (x, z, angle, half) => (p) => {
  const [dx, dz] = [p[0] - x, p[2] - z];
  const off = Math.atan2(dz, dx) - angle;
  return (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) - half) * Math.hypot(dx, dz);
};
export const both =
  (...f) =>
  (p) =>
    Math.max(...f.map((g) => g(p)));
export const any =
  (...f) =>
  (p) =>
    Math.min(...f.map((g) => g(p)));
