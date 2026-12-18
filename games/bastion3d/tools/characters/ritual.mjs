// The mortar, priest and bone witch use distinct equipment poses during an attack.
import { ease } from './anatomy.mjs';

const bell = (u, start, peak, end) => ease(start, peak, u) * ease(end, peak, u);
// Settle the tube, release, recoil and return it to the carry position.
function gunPose(p, u) {
  const brace = bell(u, 0.02, 0.4, 0.95);
  const recoil = bell(u, 0.55, 0.59, 0.75);
  Object.assign(p, {
    lean: 0.13 + 0.32 * brace - 0.26 * recoil,
    twist: -0.17 + 0.14 * brace,
  });
}
function invoke(p, u) {
  const rise = bell(u, 0.03, 0.42, 0.66);
  const strike = bell(u, 0.39, 0.61, 0.99);
  Object.assign(p, {
    lean: 0.06 - 0.18 * rise + 0.26 * strike,
    twist: 0.16 + 0.24 * rise - 0.43 * strike,
    armL: -0.27 - 1.05 * strike,
    armLz: 0.32 + 0.69 * rise,
    elbowL: -0.49 - 0.42 * rise,
  });
}

export function ritual(id, p, mode, u) {
  if (id === 'mortar') gunPose(p, mode === 1 ? u : 0);
  if (id === 'witch') invoke(p, mode === 1 ? u : 0);
  if (id === 'priest') {
    const cast = mode === 1 ? bell(u, 0.18, 0.55, 0.94) : 0;
    const rise = mode === 1 ? bell(u, 0.03, 0.33, 0.58) : 0;
    Object.assign(p, {
      lean: 0.025 + 0.12 * cast,
      twist: -0.08 + 0.27 * rise - 0.31 * cast,
      armR: -0.16 - 0.66 * rise - 1.03 * cast,
      armRz: -0.22,
      armRy: 0,
      armL: -0.21 - 0.85 * cast,
      armLz: 0.25 + 0.46 * rise,
      elbowR: -0.28 - 0.68 * rise,
      elbowL: -0.42 - 0.34 * cast,
      wpnX: 0.43 + 0.78 * rise + 1.64 * cast,
      wpnY: 0,
      wpnZ: 0.22,
      wpnRecoil: 0,
    });
  }
}
