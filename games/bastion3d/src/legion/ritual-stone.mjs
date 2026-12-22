// The wyrm's sleep: a body of stone. Souls burn cracks into it; each head breaks out on its own, the claws tear the
// chest free, and the wings throw off the rest.
import * as T from 'three/webgpu';
import { ROUSE, SHED } from '../data/rise.ts';
import { ease } from './geometry.mjs';

/** Breaths come seldom and with an effort: 2 s of stillness, then one. */
export const labour = (t) => Math.max(0, (t % 7) - 2);

/** How far each break has run (m of the sleeping body, about), `c` the stage's clock. */
export function crust(body) {
  const mesh = body.getObjectByProperty('isSkinnedMesh', true);
  const bare = new T.Vector4();
  mesh.userData.bare = bare;
  return (c) => {
    const [a, b, d] = ROUSE.map((at) => 0.2 * ease((c.wake - at) / 0.45));
    const chest = 0.21 * ease((c.wake - SHED.chest) / 0.5) + 1.1 * ease((c.exit - SHED.wings) / 0.3);
    bare.set(a, b, d, chest);
    const breath = Math.max(0, Math.sin((labour(c.t) / 5) * Math.PI));
    c.beat = c.wake > 0 ? 1 : breath * ease(c.share / 0.25);
    const waking = 0.5 * ease(c.wake / 2) + 0.6 * ease((c.exit - 0.3) / 0.6);
    mesh.userData.heat = (0.12 + 0.75 * c.share) * (0.6 + 0.4 * c.beat) + waking;
  };
}
/** Seconds since each part of the crust flew off, and from where: a bone, how wide (m). */
export const SHEDS = [
  ['Wake', ROUSE[0], 'Skull-1', 1],
  ['Wake', ROUSE[2], 'Skull1', 1],
  ['Wake', ROUSE[1], 'Skull0', 1.15],
  ['Wake', SHED.chest, 'Head_1', 1.5],
  ['Exit', SHED.wings, 'Head_0', 2.6],
  ['Exit', SHED.wings + 0.04, 'Root', 2.6],
  ['Exit', SHED.wings + 0.1, 'Tail_2', 2],
];
