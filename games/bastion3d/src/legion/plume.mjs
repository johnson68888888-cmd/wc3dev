// Horde combat • plume

import { vector } from './geometry.mjs';
import { sheets } from './oak-fx.mjs';
import { TONGUE } from './oak-sheet.mjs';
import { active } from './stage.mjs';

function tongue(p, long, wide, u, seed, c, lean) {
  const sway = Math.sin(seed * 5.1 + u * 5) * 0.16;
  sheets.plume(
    TONGUE,
    seed % 17,
    u,
    c,
    active.length > 4 ? 3 : 6,
    (f) => {
      const q = p.clone();
      q.y += long * (f + 0.18 * u);
      if (lean) q.addScaledVector(lean, long * (0.55 * f * f + 0.16 * u));
      return q.addScaledVector(sideOf(lean), long * sway * f * Math.sin(f * 3 + u * 4));
    },
    (f) => wide * (0.55 + 0.6 * f) * (1 - 0.35 * f * f),
  );
}

function sideOf(v) {
  return v ? vector(-v.z, 0, v.x) : vector(1, 0, 0);
}

export { sideOf, tongue };
