// Shared by the widow's motions: where a bare hand is, where its fingers point, where its palm looks and how far it is
// closed; and how her wings are held.
import { heldAt } from './limb.mjs';

export const lefts = (left, point, palm, fist = 0) => ({ left, point, palm, fist });
export const rights = (right, aims, faces, grasp = 0) => ({ right, aims, faces, grasp });
export const both = (...own) => ({ ...lefts(...own), ...rights(...own) });
export const SPREAD = { lift: 30, fore: -22, curl: -10 };
export const AIR = {
  y: 0.1,
  lean: 9,
  bow: 6,
  nod: -11,
  bare: 1,
  ...both([0.07, 0.05, 0.2], [0.5, -0.8, 0.4], [0.1, 0, -1], 0.2),
  drift: [-13, 0],
  flare: -9,
  lift: 8,
  fore: -6,
};
export const WRAPPED = { fore: 92, curl: 84, lift: -4, fold: 0.1 };
/** The bare right hand laid exactly as if it held something at `at` that points to (az, el). */
export function asIfHeld(at, az, el) {
  const { along, edge } = heldAt(az, el, 0);
  return rights(at, edge.toArray(), along.clone().cross(edge).toArray(), 1);
}
const bent = (a, b, c, u) => a.map((v, i) => v * (1 - u) ** 2 + 2 * b[i] * u * (1 - u) + c[i] * u * u);
const eased = (u) => {
  const s = Math.max(0, Math.min(1, u));
  return s * s * s * (s * (6 * s - 15) + 10);
};
/** The bare left hand from `a` past `b` to `c` in one unbroken sweep between seconds `from` and `to`, as rows of its
 *  own: the wrist leads and the fingers come after it. `body(u)` is the rest of her on the way. */
export function floats([from, to], [a, b, c], body) {
  const STEPS = Math.round((to - from) / 0.04);
  return Array.from({ length: STEPS }, (_, k) => {
    const s = (k + 1) / STEPS;
    const [u, late] = [eased(s), eased((s - 0.09) / 0.91)];
    const [left, point, palm] = [
      bent(a.left, b.left, c.left, u),
      ...['point', 'palm'].map((n) => bent(a[n], b[n], c[n], late)),
    ];
    const fist = a.fist + (c.fist - a.fist) * late;
    return [from + (to - from) * s, { ...body(u), left, point, palm, fist }, 'line'];
  });
}
