// The corrupted prelate's fire: its colours, and how the staff drinks it in before a skill.
import { groundY } from '../world/heights.ts';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { sheets } from './oak-fx.mjs';
import { BREATH } from './oak-sheet.mjs';
import { tongue } from './plume.mjs';
import { sat } from './stage.mjs';

const FIRE = [1, 0.21, 0.03];
const DEEP = [0.95, 0.07, 0.015];
const GOLD = [1, 0.46, 0.1];
const SMOKE = [0.09, 0.062, 0.052];

const onGround = (p, y = 0) => {
  p.y = groundY(p.x, p.z) + y;
  return p;
};

/** The staff drinks fire: tongues are drawn along the haft into the ruby while he holds it up. */
function gather({ s, h, tip, solo, shine }, from, to) {
  const k = ease((s - from) / 0.25) * (1 - ease((s - to) / 0.07));
  if (k <= 0.01) return;
  const gem = tip('Focus');
  const grip = tip('Grip');
  shine(gem, 4 * k, h * 0.3);
  for (let i = 0; i < (solo ? 7 : 3); i++) {
    const u = (s * 2.3 + i / 7) % 1;
    const a = i * 2.4 + s * 5;
    const off = vector(Math.sin(a), 0.2, Math.cos(a)).multiplyScalar(h * 0.13 * (1 - u));
    const path = (f) => mixV(grip, gem, sat(u - 0.35 * (1 - f))).add(off.clone().multiplyScalar(1 - f * 0.6));
    sheets.plume(BREATH, i * 2.7, 0.15 + 0.4 * u, ink(FIRE, 0.8 * k), 6, path, (f) => h * 0.05 * (0.5 + f));
  }
  for (let i = 0; i < 4; i++)
    tongue(gem, h * 0.2 * k, h * 0.1, (s * 1.9 + i * 0.27) % 1, i * 3.3, ink(i % 2 ? GOLD : FIRE, 0.75 * k));
}

export { DEEP, FIRE, GOLD, gather, onGround, SMOKE };
