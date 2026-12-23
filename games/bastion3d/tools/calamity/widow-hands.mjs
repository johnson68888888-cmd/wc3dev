// Shared by the widow's motions: where a bare hand is, where its fingers point, where its palm looks and how far it is
// closed; and how her wings are held.
import { heldAt } from './limb.mjs';

export const lefts = (left, point, palm, fist = 0) => ({ left, point, palm, fist });
export const rights = (right, aims, faces, grasp = 0) => ({ right, aims, faces, grasp });
export const both = (...own) => ({ ...lefts(...own), ...rights(...own) });
export const SPREAD = { lift: 30, fore: -22, curl: -10 };
export const WRAPPED = { fore: 92, curl: 84, lift: -4, fold: 0.1 };
/** The bare right hand laid exactly as if it held something at `at` that points to (az, el). */
export function asIfHeld(at, az, el) {
  const { along, edge } = heldAt(az, el, 0);
  return rights(at, edge.toArray(), along.clone().cross(edge).toArray(), 1);
}
