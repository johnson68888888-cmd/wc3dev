// The fallen emperor's great move and his waking: two panes of the night sky, torn apart along one seam and thrown down
// to both sides; and the cocoon of night that the eclipsed god bursts.
import { SUNDER } from '../data/calamity-eclipse.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { from, glassThorn, jut, NIGHT_COLD, NIGHT_VIOLET, unit } from './eclipse-show.ts';
import { brokeAt, dustWall, type OmenShow, plates, spent, TAU } from './show-kit.ts';

const { from: NEAR, to: FAR, wide: WIDE, safe: SAFE, hooked, torn, slam } = SUNDER;
const PARTS = 3;
/** The light behind the sky. */
const SEAM: Tint = [0.1, 0.07, 0.24];
/** How far from upright the panes lean, 0..pi/2: hooked with a jerk, dragged open against their weight, let go. */
function leanAt(a: number): number {
  if (a < hooked) return 0;
  const jerk = 0.07 * jut(a - hooked);
  const drag = unit((a - hooked - 0.12) / (torn - hooked - 0.12));
  const shiver = 0.014 * Math.sin(a * 70) * drag;
  const fall = unit((a - torn) / (slam - torn));
  return Math.min(Math.PI / 2 - 0.02, jerk + 0.62 * drag ** 1.7 + shiver + 1.0 * fall ** 2.2);
}
function doors(s: Brood, o: Omen, a: number, cut: number): void {
  const lean = leanAt(cut >= 0 ? a - cut : a);
  const long = (FAR - NEAR) / PARTS;
  const [ax, az] = [Math.sin(o.yaw), Math.cos(o.yaw)];
  const apart = 0.25 + (SAFE - 0.25) * unit((a - hooked) / (slam - hooked));
  for (let i = 0; i < PARTS * 2; i++) {
    const [k, side] = [i >> 1, i % 2 ? 1 : -1];
    // the sword opens it from him outwards
    const up = jut(a - 0.035 * k);
    if (up <= 0) continue;
    const tall = WIDE;
    // no two neighbours break alike
    const flip = k % 2 ? -side : side;
    const [sn, cs] = [Math.sin(lean), Math.cos(lean)];
    const [rx, rz] = [-Math.cos(o.yaw) * side, Math.sin(o.yaw) * side];
    const [x, z] = from(o, NEAR + long * (k + 0.5), side * apart);
    const y = groundY(x, z) + 0.15;
    const half = tall * (up - 0.5);
    s.glass.panes.put(
      [x + rx * sn * half, y + cs * half + 0.25 * sn, z + rz * sn * half],
      [ax * long * flip, 0, az * long * flip],
      [rx * sn * tall, cs * tall, rz * sn * tall],
      0.36,
      {
        broken: cut >= 0 ? cut : a - slam,
        crack: 1.4 * unit((a - torn + 0.3) / (slam - torn + 0.3)) ** 2 + 0.8 * Math.exp(-a * 5),
        heat: 0.5 + 2 * Math.exp(-a * 3) + (a > torn ? 0.8 : 0),
        fling: 10,
        side: -flip * side,
        floor: y,
        seed: o.seed + i * 17,
      },
    );
  }
}
/** The one white seam: on the ground, and standing between the panes until they fall. */
function seam(s: Brood, o: Omen, a: number): void {
  const left = unit(1 - (a - slam) / 1.1);
  if (left <= 0) return;
  const [nx, nz] = from(o, NEAR - 1, 0);
  const [fx, fz] = from(o, NEAR + (FAR - NEAR) * unit(a / 0.1), 0);
  const wide = a < 0.25 ? 2.6 : 1.5 + 1.2 * unit((a - hooked) / 0.6);
  s.air.beam([nx, groundY(nx, nz) + 0.2, nz], [fx, groundY(fx, fz) + 0.2, fz], wide * left, NIGHT_COLD, o.seed, 0.12);
  if (a > slam) return;
  const open = 0.35 + 0.65 * unit((a - hooked) / 0.5);
  for (let k = 0; k < 12; k++) {
    const d = NEAR + ((FAR - NEAR) * (k + 0.5)) / 12;
    if (a < 0.01 * k) continue;
    const [x, z] = from(o, d, 0);
    s.air.jet(
      x,
      groundY(x, z),
      z,
      0,
      1,
      0,
      WIDE * (0.7 + 0.35 * dice(k, 9)) * jut(a - 0.01 * k),
      2.4 + 3 * open,
      SEAM,
      k * 7,
      0.18,
    );
  }
}
function crash(s: Brood, o: Omen, b: number): void {
  if (b <= 0 || b > 2.2) return;
  camShake(0.2 * Math.exp(-b * 4.5));
  for (let i = 0; i < 64; i++) {
    const side = i % 2 ? 1 : -1;
    const d = NEAR + (FAR - NEAR) * dice(i, 1);
    const out = SAFE + (WIDE - SAFE) * dice(i, 2) + spent(b * 4) * 5;
    const [x, z] = from(o, d, side * out);
    s.dust(x, groundY(x, z) + 0.6 + 1.6 * b, z, 2 + b * 3, i, 0.05 + b * 0.45, CLOD);
  }
  for (let k = 0; k < 6; k++) {
    const [x, z] = from(o, NEAR + 4 + (k >> 1) * 7.5, (k % 2 ? 1 : -1) * (WIDE * 0.75));
    plates(s, x, z, 3.2, b - 0.03, 6, 3, o.seed + k * 9);
    s.hurl(x, z, 2, b, 8, 13, 1.5, o.seed + k * 60);
  }
}
/** Awake, he makes the splinters stand up once more. */
function spikes(s: Brood, o: Omen, b: number): void {
  if (b <= 0 || b > 4) return;
  camShake(0.09 * Math.exp(-b * 6));
  for (let i = 0; i < 74; i++) {
    const side = i % 2 ? 1 : -1;
    const [d, out] = [NEAR + (FAR - NEAR) * dice(i, 3), SAFE + 1 + (WIDE - SAFE - 1) * dice(i, 4)];
    const [x, z] = from(o, d, side * out);
    const t = b - 0.012 * d * dice(i, 5);
    glassThorn(s, x, z, o.yaw - (side * Math.PI) / 2, 0.15 + 0.4 * dice(i, 6), 3 + 4.6 * dice(i, 7) ** 1.4, t, 0.9, i);
    if (t > 0 && t < 0.7 && i % 2) s.dust(x, groundY(x, z) + 0.5 + t, z, 1.3 + 2 * t, i, 0.1 + t, CLOD);
  }
}
export const sunderShow: OmenShow = (s, o, a) => {
  const cut = brokeAt(o, a);
  doors(s, o, a, cut);
  camShake(0.09 * Math.exp(-a * 7));
  if (cut >= 0) return;
  if (a > hooked && a < slam) camShake(0.025);
  seam(s, o, a);
  crash(s, o, a - slam);
  if (o.path[0]) spikes(s, o, a - slam - SUNDER.spikes.wait);
};
/** Where the seam will open, drawn thin over the ground from `u` 0..1 while the sword goes up. */
export function seamOmen(s: Brood, o: { x: number; z: number; yaw: number }, u: number): void {
  const [sn, c] = [Math.sin(o.yaw), Math.cos(o.yaw)];
  const at = (d: number): [number, number, number] => {
    const [x, z] = [o.x + sn * d, o.z + c * d];
    return [x, groundY(x, z) + 0.12, z];
  };
  s.air.beam(at(NEAR), at(NEAR + (FAR - NEAR) * unit(u * 1.6)), 0.35 + 0.5 * u, NIGHT_VIOLET, 3, 0.2);
}
/** Seconds after the first shard moves at which the cocoon bursts. */
const BURST = 1.75;
export const shroudShow: OmenShow = (s, o, a) => {
  if (a > BURST + 3.4) return;
  const cut = brokeAt(o, a);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const u = unit((a - 0.04 * i) / 0.95);
    const in_ = u * u * (3 - 2 * u);
    const turn = o.yaw + (i / n) * TAU + (1 - in_) * 1.5;
    const upper = i % 2;
    const r = 4.3 + 15 * (1 - in_);
    const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
    const tilt = 0.22 * (upper ? -1 : 1);
    const tall = 9.2;
    s.glass.panes.put(
      [o.x + dx * r, o.y + (upper ? 14.6 : 6.4) + 7 * (1 - in_), o.z + dz * r],
      [dz * 6.4 * u, 0, -dx * 6.4 * u],
      [dx * tilt * tall, tall * u, dz * tilt * tall],
      0.3,
      {
        broken: cut >= 0 ? cut : a - BURST,
        crack: unit((a - 1.1) / 0.6) ** 2 * 1.7,
        heat: 0.4 + 1.6 * unit((a - 1.1) / 0.6),
        fling: 24,
        floor: o.y + 0.1,
        seed: o.seed + i * 5,
      },
    );
  }
  if (a > 1.05 && a < BURST && cut < 0) {
    const u = (a - 1.05) / (BURST - 1.05);
    const [x, z] = from(o, 4.7, 0);
    s.air.beam([x, o.y + 18.5, z], [x, o.y + 18.5 - 16 * unit(u * 1.5), z], 0.6 + 1.4 * u, NIGHT_COLD, 5, 0.15);
  }
};
export const ariseShow: OmenShow = (s, o, a) => {
  dustWall(s, o.x, o.z, 3, 13, a, 50, 2.5, o.seed);
  plates(s, o.x, o.z, 6, a, 14, 2.6, o.seed);
  if (a < 0.35) s.air.glow(o.x, o.y + 9, o.z, 10, NIGHT_VIOLET, 1.6 * (1 - a / 0.35));
  camShake(0.12 * Math.exp(-a * 5));
};
