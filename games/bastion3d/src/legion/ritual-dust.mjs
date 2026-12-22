// What a boss's stage does to the ground: earth where the piece breaks through, dust and hot chips under each blow.
import { RISE } from '../data/rise.ts';
import { dice } from '../fx/cards.ts';
import { bell } from './geometry.mjs';
import { glow, lodLevel, loop, pose, puff } from './works-air.mjs';

const earth = [0.4, 0.33, 0.26];
export const ash = [0.5, 0.43, 0.37];
/** Dust thrown outwards along the ground by a blow `r` seconds ago. */
export function burst(x, z, r, power, col = ash) {
  const life = 0.9 + 0.5 * power;
  if (r <= 0 || r >= life) return;
  const n = Math.round((lodLevel ? 8 : 12) * (0.6 + power));
  const u = r / life;
  const far = (1.2 + 3.2 * power) * (1 - (1 - u) ** 3);
  for (let i = 0; i < n; i++) {
    const a = ((i + dice(i, 3) * 0.7) / n) * Math.PI * 2;
    const k = far * (0.6 + 0.5 * dice(i, 6));
    puff(
      x + Math.cos(a) * k,
      0.12 + 0.55 * u * power,
      z + Math.sin(a) * k,
      col,
      (1 + 2 * u) * (0.6 + power * 0.8),
      i,
      u,
      0.6,
    );
  }
}
/** Hard bits flying off a blow at (x, y, z), falling as they cool. */
export function sparks(x, y, z, r, n, speed, col) {
  if (r <= 0 || r > 0.9) return;
  for (let i = 0; i < (lodLevel ? n / 3 : n); i++) {
    const a = dice(i, 5) * Math.PI * 2;
    const v = speed * (0.35 + 0.65 * dice(i, 9));
    const h = y + v * (0.2 + 0.8 * dice(i, 2)) * r - 7 * r * r;
    if (h > 0.03)
      glow(x + Math.cos(a) * v * r * 0.7, h, z + Math.sin(a) * v * r * 0.7, col, 0.075, (1 - r / 0.9) * 1.8, 1.8);
  }
}

/** The ground opens as the piece comes up, and closes over what crumbles. */
export function ground(t) {
  const { raise, fade, size, clock } = pose;
  const r = (size || 6) * 0.42;
  const k = bell(raise, 0, 0.12, 0.75, 1) + bell(fade, 0, 0.2, 0.7, 1) * 0.8;
  if (k > 0.01)
    for (let i = 0; i < (lodLevel ? 12 : 18); i++) {
      const u = loop(t * 0.7 + dice(i, 4));
      const a = i * 2.4;
      const far = r * (0.85 + 0.55 * u);
      const y = 0.1 + 0.8 * u + fade * 2.4 * dice(i, 8);
      puff(Math.cos(a) * far, y, Math.sin(a) * far, earth, (1 + 1.6 * u) * k, i, u, 0.7);
    }
  for (const [clip, when, , power, dust] of RISE[pose.id].beats) {
    if (!dust) continue;
    const r1 = clip === 'Exit' ? clock.exit - when : clock.exit < 0 ? clock.wake - when : -1;
    burst(dust[0], dust[1], r1, power);
  }
}
