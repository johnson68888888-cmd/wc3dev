// The mortar, priest and bone witch use distinct equipment poses during an attack.
import { ease } from './anatomy.mjs';

const bell = (u, start, peak, end) => ease(start, peak, u) * ease(end, peak, u);
// Settle the tube, release, recoil and return it to the carry position.
function gunPose(p, u) {
  const brace = bell(u, 0.02, 0.4, 0.95);
  const recoil = bell(u, 0.46, 0.53, 0.68);
  Object.assign(p, {
    lean: 0.13 + 0.32 * brace - 0.26 * recoil,
    twist: -0.17 + 0.14 * brace,
    armR: -0.38 + 0.26 * brace - 0.17 * recoil,
    armRz: -0.18,
    armRy: 0,
    armL: -0.34 - 0.42 * brace,
    armLz: 0.18 - 0.51 * brace,
    elbowR: -0.83 + 0.59 * brace,
    elbowL: -0.43 - 0.52 * brace,
    wpnX: 1.51 - 0.87 * brace + 0.14 * recoil,
    wpnY: 0,
    wpnZ: 0.18 - 0.12 * brace,
    wpnRecoil: recoil * 0.09,
  });
}
function invoke(p, u) {
  const rise = bell(u, 0.03, 0.42, 0.66);
  const strike = bell(u, 0.39, 0.61, 0.99);
  Object.assign(p, {
    lean: 0.06 - 0.18 * rise + 0.26 * strike,
    twist: 0.16 + 0.24 * rise - 0.43 * strike,
    armR: -0.18 - 1.49 * rise - 0.52 * strike,
    armRz: -0.24 - 0.27 * rise,
    armRy: 0,
    armL: -0.27 - 1.05 * strike,
    armLz: 0.32 + 0.69 * rise,
    elbowR: -0.41 - 0.74 * rise,
    elbowL: -0.49 - 0.42 * rise,
    wpnX: 0.59 + 2.18 * rise + 0.48 * strike,
    wpnY: 0,
    wpnZ: 0.25 + 0.27 * rise,
    wpnRecoil: 0,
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
