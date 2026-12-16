// A hollow brass clock and hanging weights ride the wing roots. The sand flows up toward the rim.
import { CANTICLE as C } from '../data/father.ts';
import { CROWN_FRAME as dial, FATHER_SOCKETS as points } from '../render/father-pose.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { ribbonPoint } from './strike-batch.ts';

const gilt = [1.84, 0.75, 0.17] as const;
const blood = [2.37, 0.028, 0.055] as const;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

function weights(clock: number, power: number): void {
  const { x, y, z, r, yaw } = dial;
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  for (let j = -1; j <= 1; j++) {
    const len = j ? 0.57 : 1.04;
    const angle = Math.sin((clock * 3.57) / Math.sqrt(len) + j * 0.17) * (0.105 + 0.077 * power);
    const side = j * r * 0.53;
    const px = x + cs * side;
    const py = y - r * (j ? 0.51 : 0.738);
    const pz = z - sn * side;
    const offset = r * len * Math.sin(angle);
    const tx = px + cs * offset;
    const ty = py - r * len * Math.cos(angle);
    const tz = pz - sn * offset;
    const w = r * (j ? 0.058 : 0.093);
    ribbonPoint(true, px, py, pz, 0.014 * cs, 0, -0.014 * sn, gilt, 0.66);
    ribbonPoint(false, tx, ty, tz, 0.012 * cs, 0, -0.012 * sn, gilt, 0.48);
    RITE.weight.stand(tx, ty, tz, w, w * 2.4, 0.69 + power * 0.2, TONE.gilt, yaw, 0, angle);
    RITE.weight.stand(tx, ty, tz, w * 1.12, w * 1.49, 0.63 + power * 0.49, TONE.ichor, yaw + 0.785, 0, angle);
    RITE.star.face(tx, ty, tz, w * 3.7, 0.21 + 0.38 * power, TONE.ichor);
  }
}

// Time runs upward along the cloak. Each grain returns to the underside of the clock.
function sand(clock: number, power: number): void {
  const { x, y, z, r, yaw } = dial;
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  for (let i = 0; i < 24; i++) {
    const u = (i * 0.618 + clock * (0.32 + 0.024 * (i % 5))) % 1;
    const a = i * 2.4 + u * 2.1;
    const side = (i % 2 ? 1 : -1) * (0.63 + 0.17 * Math.cos(a) + 0.16 * (1 - u)) * r;
    const depth = Math.sin(a) * 0.22 * r;
    const px = x + cs * side + sn * depth;
    const pz = z - sn * side + cs * depth;
    const py = y - r * (2.49 - 2.31 * u);
    const w = 0.021 * r * Math.sin(u * Math.PI) * (0.79 + 0.56 * power);
    const ink = i % 3 ? gilt : blood;
    ribbonPoint(true, px, py, pz, w * cs, 0, -w * sn, ink, 0.77);
    ribbonPoint(false, px, py - 6.3 * w, pz, 0, 0, 0, ink, 0);
  }
}
export function vestments(yaw: number, skill: number, p: number, clock: number): void {
  const v = skill === C.knell ? 1 : skill === C.ribs ? 0.5 : 0.23;
  const power = skill < 0 ? 0 : clamp(p * 3.2) * clamp((0.85 - p) * 2.94) * v;
  const { x, y, z, r } = dial;
  RITE.hours.stand(x, y, z, r, r, 0.59 + power * 0.34, TONE.gilt, dial.yaw);
  RITE.veil.stand(x, y, z, r, 1, 0.62 + power * 0.34, -0.01 - clock * 0.31, dial.yaw, Math.PI / 2);
  weights(clock, power);
  sand(clock, power);
  const heart = points[2];
  RITE.star.face(
    heart.x + Math.sin(yaw) * 0.38,
    heart.y - 0.23,
    heart.z + Math.cos(yaw) * 0.38,
    0.47 + 0.23 * power,
    0.48 + 0.11 * Math.cos(clock * 5.1) + power * 0.29,
    skill === C.harvest ? TONE.soul : TONE.ichor,
  );
}
