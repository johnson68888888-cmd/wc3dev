// The fallen emperor's great move: the ground splits along one seam and a black cliff stands up on either side of it.
// His wings tear the two apart, and they come down outwards with all their weight.
import { SUNDER } from '../data/calamity-eclipse.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { CORONA, coronaRing, crag, from, jut, NIGHT_COLD, NIGHT_VIOLET, scatter, unit } from './crags.ts';
import { brokeAt, type OmenShow, plates, spent, TAU } from './show-kit.ts';

const { from: NEAR, to: FAR, wide: WIDE, safe: SAFE, hooked, torn, slam } = SUNDER;
const PER = 11;
/** How far from upright the cliffs lean, 0..pi/2: hooked with a jerk, dragged open against their weight, let go. */
function leanAt(a: number): number {
  if (a < hooked) return 0;
  const jerk = 0.07 * jut(a - hooked);
  const drag = unit((a - hooked - 0.12) / (torn - hooked - 0.12));
  const shiver = 0.014 * Math.sin(a * 70) * drag;
  const fall = unit((a - torn) / (slam - torn));
  return Math.min(Math.PI / 2 - 0.05, jerk + 0.62 * drag ** 1.7 + shiver + 1.0 * fall ** 2.2);
}
/** The two rows of a cliff: the tall one along the seam, and a lower one that leans against it from outside. */
const ROWS = [
  { kind: 'crag', low: 0.8, more: 0.24, slim: 0.6, slack: 0.03, off: 0, along: 0.5, n: 5, size: 3.6 },
  { kind: 'spire', low: 0.42, more: 0.26, slim: 0.85, slack: 0.12, off: 1.9, along: 0.95, n: 3, size: 2.6 },
] as const;
function rock(s: Brood, o: Omen, k: number, side: number, row: 0 | 1, a: number, cut: number): void {
  const j = o.seed + k * 11 + row * 191 + side * 250;
  // the sword opens it from him outwards
  const t = a - 0.012 * k - 0.05 * row;
  if (t <= 0) return;
  const w = ROWS[row];
  const sun = o.path[0] === 1 ? 1 : 0;
  const long = WIDE * (w.low + w.more * dice(j, 1));
  const whole = cut < 0;
  const lean = leanAt(whole ? a : a - cut) + w.slack * dice(j, 2);
  const turn = o.yaw - (side * Math.PI) / 2 + (dice(j, 3) - 0.5) * 0.35;
  const strain = unit((a - hooked) / (slam - hooked));
  const d = NEAR + ((FAR - NEAR) * (k + w.along)) / PER;
  const [x, z] = from(o, d, side * (0.9 + (SAFE - 0.5) * strain + w.off));
  const y = groundY(x, z);
  const way = [Math.sin(turn) * Math.sin(lean), Math.cos(lean), Math.cos(turn) * Math.sin(lean)] as const;
  const b = whole ? a - slam : cut;
  if (b <= 0) {
    const sunk = -long * (1 - jut(t)) - long * 0.09;
    const heat = 0.3 + 2.4 * Math.exp(-t * 4) + 2.2 * strain ** 3;
    const p = [x + way[0] * sunk, y + way[1] * sunk, z + way[2] * sunk];
    s.glass.put(w.kind, p, way, dice(j, 9) * TAU, long, long * w.slim, heat, sun);
    return;
  }
  // it breaks where it lies, all along
  for (let h = 0; h < 3; h++) {
    const at = long * (0.2 + 0.32 * h);
    const p = [x + way[0] * at, y + 0.5 + way[1] * at, z + way[2] * at] as const;
    scatter(s, p, b, { n: w.n, speed: 9, size: w.size, up: 0.75, sun, heat: 2.4, life: 3.4 }, j + h * 37);
  }
}
/** The seam: a line of light on the ground, and what shines up out of it between the cliffs. */
function seam(s: Brood, o: Omen, a: number): void {
  const left = unit(1 - (a - slam) / 1.1);
  if (left <= 0) return;
  const awake = o.path[0] === 1;
  const [nx, nz] = from(o, NEAR - 1, 0);
  const [fx, fz] = from(o, NEAR + (FAR - NEAR) * unit(a / 0.1), 0);
  const wide = a < 0.25 ? 2.2 : 1.1 + 0.9 * unit((a - hooked) / 0.6);
  const tint = awake ? CORONA : NIGHT_COLD;
  s.air.beam([nx, groundY(nx, nz) + 0.2, nz], [fx, groundY(fx, fz) + 0.2, fz], wide * left, tint, o.seed, 0.12);
  const open = unit((a - hooked) / 0.5);
  if (a > slam || open <= 0) return;
  for (let k = 0; k < 9; k++) {
    const [x, z] = from(o, NEAR + ((FAR - NEAR) * (k + dice(k, 3))) / 9, 0);
    const long = WIDE * (0.25 + 0.4 * dice(k, 9)) * open;
    const light = awake ? ([0.5, 0.22, 0.05] as const) : ([0.09, 0.05, 0.24] as const);
    s.air.jet(x, groundY(x, z), z, 0, 1, 0, long, 1.6 + open, light, k * 7, 0.18);
  }
}
function crash(s: Brood, o: Omen, b: number): void {
  if (b <= 0 || b > 2.2) return;
  camShake(0.22 * Math.exp(-b * 4.5));
  for (let i = 0; i < 74; i++) {
    const side = i % 2 ? 1 : -1;
    const d = NEAR + (FAR - NEAR) * dice(i, 1);
    const out = SAFE + (WIDE - SAFE) * dice(i, 2) + spent(b * 4) * 5;
    const [x, z] = from(o, d, side * out);
    s.dust(x, groundY(x, z) + 0.6 + 1.6 * b, z, 2.2 + b * 3, i, 0.05 + b * 0.45, CLOD);
  }
  for (let k = 0; k < 6; k++) {
    const [x, z] = from(o, NEAR + 4 + (k >> 1) * 7.5, (k % 2 ? 1 : -1) * (WIDE * 0.75));
    plates(s, x, z, 3.2, b - 0.03, 6, 3, o.seed + k * 9);
    s.hurl(x, z, 2, b, 8, 13, 1.5, o.seed + k * 60);
  }
}
/** Awake, the wreck stands up once more, and the corona breaks out of the ground beneath it. */
function spikes(s: Brood, o: Omen, b: number): void {
  if (b <= 0 || b > 4) return;
  camShake(0.13 * Math.exp(-b * 5));
  for (let i = 0; i < 70; i++) {
    const side = i % 2 ? 1 : -1;
    const [d, out] = [NEAR + (FAR - NEAR) * dice(i, 3), SAFE + 1.2 + (WIDE - SAFE - 1.2) * dice(i, 4)];
    const [x, z] = from(o, d, side * out);
    const long = 3.4 + 5.4 * dice(i, 7) ** 1.4;
    const lean = 0.15 + 0.4 * dice(i, 6);
    const turn = o.yaw - (side * Math.PI) / 2;
    crag(s, x, z, b - 0.012 * d * dice(i, 5), { turn, lean, long, stands: 0.95, sun: 1, pieces: 5, fling: 9 }, i);
  }
  for (let k = 0; k < 8; k++) {
    const [x, z] = from(o, NEAR + 3.4 + (k >> 1) * 5.4, (k % 2 ? 1 : -1) * (SAFE + (WIDE - SAFE) * 0.52));
    coronaRing(s, x, z, b - 0.07 * (k >> 1), { r: 1.9, high: 11, out: 2.4 }, o.seed + k * 23);
  }
}
export const sunderShow: OmenShow = (s, o, a) => {
  const cut = brokeAt(o, a);
  if (a < slam + 3.6)
    for (let k = 0; k < PER; k++)
      for (const side of [-1, 1]) for (const row of [0, 1] as const) rock(s, o, k, side, row, a, cut);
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
