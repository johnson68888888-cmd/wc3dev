// The second wave of the emperor's moves, when the fire in his bones catches: lances of bone up the crack, the pile he
// raked home going up, the fist that bursts, the toll that runs out, and what burns under the ground he tears out.
import { CAGE, DECREE, KNELL_WAVE, RAKE, UPROOT } from '../data/calamity-emperor.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { BONE, type Brood } from './brood.ts';
import type { Curl } from './finger-bones.ts';
import { SOUL } from './grave-fire.ts';
import { brokeAt, TAU } from './show-kit.ts';

type Spot = readonly [x: number, z: number];
const aheadOf = (o: Omen, ahead: number, left = 0): Spot => {
  const [s, c] = [Math.sin(o.yaw), Math.cos(o.yaw)];
  return [o.x + s * ahead + c * left, o.z + c * ahead - s * left];
};
/** Gobs of fire thrown up and out from (x, z). */
function embers(s: Brood, [x, z]: Spot, b: number, n: number, speed: number, size: number, seed: number): void {
  if (b <= 0 || b > 1.5) return;
  for (let i = 0; i < n; i++) {
    const j = seed + i * 5;
    const turn = ((i + dice(j, 1)) / n) * TAU;
    const v = speed * (0.2 + 0.5 * dice(j, 2));
    const lift = speed * (0.6 + 0.7 * dice(j, 3));
    const [px, pz] = [x + Math.sin(turn) * v * b, z + Math.cos(turn) * v * b];
    const y = groundY(px, pz) + 0.5 + lift * b - 10 * b * b;
    if (y < groundY(px, pz)) continue;
    const wide = size * (0.35 + 0.65 * dice(j, 4) ** 2) * (1 - 0.45 * b);
    s.pyre.gob(px, y, pz, Math.sin(turn) * v, lift - 20 * b, Math.cos(turn) * v, wide, 1.1 - 0.7 * b);
  }
}
interface Blaze {
  rx: number;
  rz: number;
  high: number;
  out: number;
  hang: number;
  fall: number;
  yaw?: number;
  run?: number;
}
function blaze(s: Brood, [x, z]: Spot, age: number, seed: number, w: Blaze): void {
  s.pyre.curtain({ x, z, age, seed, rise: 0.09, yaw: 0, run: 0, ...w });
}
const LANCE: Curl = [-0.12, 0.1, 0.14, 0.12];
/** A lance of bone shoots out of the ground at `at`, leaning along `turn`, burns at its foot and falls to pieces. */
function lance(s: Brood, at: Spot, turn: number, tall: number, b: number, stays: number, seed: number): void {
  if (b <= 0 || b > stays + 2.4) return;
  const [x, z] = at;
  const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
  const up = 1 - Math.exp(-b * 19);
  const y = groundY(x, z);
  const lean = 0.34 + 0.2 * dice(seed, 1);
  s.fingers.finger(
    [x, y - tall * (1.02 - 0.95 * up), z],
    [dx * lean, 1, dz * lean],
    [dx, 0, dz],
    tall / s.fingers.long,
    LANCE,
    b - stays,
  );
  crustPlate(s.air, x + dx, z + dz, Math.atan2(dz, dx), b, 0.9 + tall * 0.13, seed, 1.2, 0);
  if (b > stays + 0.4) return;
  const low = Math.min(1, (stays + 0.4 - b) * 2);
  for (let i = 0; i < 3; i++) {
    const long = tall * (0.3 + 0.22 * dice(seed, i + 3)) * low * (0.8 + 0.2 * Math.sin(b * 23 + i * 2));
    const a = turn + (i - 1) * 1.4;
    s.air.jet(
      x + Math.sin(a) * 0.5,
      y,
      z + Math.cos(a) * 0.5,
      dx * 0.2,
      0.98,
      dz * 0.2,
      long,
      1.5,
      SOUL,
      seed + i,
      0.1,
    );
  }
}
/** The second finger splits the ground on from where it struck, and lances run up the crack, each taller. */
export function decreeLane(s: Brood, o: Omen, a: number): void {
  const { from, to, wait, over } = DECREE.lane;
  for (let i = 0; i < 6; i++) {
    const u = i / 5;
    const at = aheadOf(o, from + (to - from) * u, (i % 2 ? 1 : -1) * 0.75);
    const b = a - wait - over * u;
    lance(s, at, o.yaw + (i % 2 ? 0.5 : -0.5), 5 + 5.5 * u, b, 0.85 + 0.1 * i, o.seed + i * 17);
    blaze(s, at, b, o.seed + i, {
      rx: 0.7,
      rz: 1.5,
      high: 2.2 + 2.2 * u,
      out: 1.1,
      hang: 0.03,
      fall: 0.26,
      yaw: o.yaw,
    });
    embers(s, at, b, 6, 8 + 3 * u, 0.75, o.seed + i * 40);
    if (b > 0) camShake(0.035 * Math.exp(-b * 14));
  }
}
export function prickFire(s: Brood, o: Omen, a: number): void {
  blaze(s, [o.x, o.z], a, o.seed, {
    rx: 0.8 * o.size,
    rz: 0.8 * o.size,
    high: 3.4 * o.size,
    out: 1.6,
    hang: 0.05,
    fall: 0.4,
  });
  embers(s, [o.x, o.z], a, 10, 9, 0.7, o.seed);
}
/** Fire follows the five claws home; what they dragged together goes up. */
export function rakeFire(s: Brood, o: Omen, a: number): void {
  const mid = (RAKE.far + RAKE.near) / 2;
  const long = (RAKE.far - RAKE.near) / 2;
  for (let k = -2; k <= 2; k++)
    blaze(s, aheadOf(o, mid, k * 1.12), a, o.seed + k, {
      rx: 0.22,
      rz: long,
      high: 2.5 + 0.7 * dice(o.seed, k + 5),
      out: 0.5,
      hang: 0.1,
      fall: 0.4,
      run: 0.3,
      yaw: o.yaw + Math.PI,
    });
  const at = aheadOf(o, RAKE.heap);
  if (brokeAt(o, a) >= 0) return;
  const b = a - RAKE.burst;
  if (b < 0) {
    // the pile glows through before it goes
    const u = Math.max(0, 1 + b / 0.3);
    if (u > 0) s.air.glow(at[0], groundY(...at) + 1.2, at[1], 3 + 3 * u, SOUL, 1.3 * u);
    return;
  }
  camShake(0.1 * Math.exp(-b * 9));
  blaze(s, at, b, o.seed + 9, { rx: 1.5, rz: 1.5, high: 8.5, out: 3.2, hang: 0.1, fall: 0.5 });
  blaze(s, at, b - 0.05, o.seed + 10, { rx: 2.7, rz: 2.7, high: 4.6, out: 2.4, hang: 0.08, fall: 0.45 });
  embers(s, at, b, 26, 15, 1.1, o.seed + 400);
  for (let i = 0; i < 7; i++) {
    const turn = o.yaw + (i / 7) * TAU + 0.3 * dice(o.seed, i);
    const root: Spot = [at[0] + Math.sin(turn) * 2.2, at[1] + Math.cos(turn) * 2.2];
    lance(s, root, turn, 6 + 2.6 * dice(o.seed, i + 9), b - 0.02 * i, 0.9, o.seed + 60 + i * 9);
  }
}
/** Light wells up inside the fist, shines between its fingers, and bursts it. `b`: seconds since it shut. */
export function cageFire(s: Brood, o: Omen, a: number): void {
  const { shuts, lasts } = CAGE;
  const y = o.y;
  if (a > 0.3 && a < lasts) {
    const u = Math.min(1, (a - 0.3) / (lasts - 0.3));
    const pant = a > shuts ? 0.8 + 0.2 * Math.sin(a * 38) : 1;
    s.air.glow(o.x, y + 3.4, o.z, 3 + 5 * u, SOUL, (0.25 + 1.8 * u * u) * pant);
    for (let i = 0; i < 9; i++) {
      const turn = (i / 9) * TAU + a * (1 + 5 * u);
      const r = (o.size - 0.8) * (1 - 0.7 * u);
      const long = (1.6 + 5 * u) * (0.8 + 0.2 * Math.sin(a * 21 + i));
      s.air.jet(o.x + Math.sin(turn) * r, y, o.z + Math.cos(turn) * r, 0, 1, 0, long, 1.4 + u, SOUL, o.seed + i, 0.15);
    }
  }
  const b = a - lasts;
  if (b <= 0) return;
  camShake(0.13 * Math.exp(-b * 8));
  blaze(s, [o.x, o.z], b, o.seed, { rx: 1.8, rz: 1.8, high: 12, out: 4, hang: 0.12, fall: 0.55 });
  blaze(s, [o.x, o.z], b - 0.04, o.seed + 1, { rx: 3.6, rz: 3.6, high: 5.6, out: 3.4, hang: 0.08, fall: 0.5 });
  embers(s, [o.x, o.z], b, 34, 18, 1.25, o.seed + 200);
}
/** Toll `k` on its way, `b` seconds after it left his palms. */
function tollRing(s: Brood, o: Omen, [x, z]: Spot, k: number, b: number): void {
  if (b <= 0 || b > 1.3) return;
  const { r, over } = KNELL_WAVE;
  const far = 1.5 + (r - 1.5) * Math.min(1, b / over);
  blaze(s, [x, z], b, o.seed + k, { rx: far, rz: far, high: 4.6 - 1.5 * k, out: 1.2, hang: over * 0.7, fall: 0.35 });
  for (let i = 0; i < 26; i++) {
    const j = o.seed + 900 + k * 50 + i;
    const ring = i % 2 ? 0.5 : 0.95;
    const turn = ((i + k * 0.5) / 26) * TAU;
    const [px, pz] = [x + Math.sin(turn) * r * ring, z + Math.cos(turn) * r * ring];
    const c = b - over * ring;
    crustPlate(s.air, px, pz, Math.atan2(Math.cos(turn), Math.sin(turn)), c, 1.3 + dice(j, 1), j, 0.35, 0);
    if (c > 0 && c < 1 && !k) s.dust(px, groundY(px, pz) + 0.6 + c, pz, 1.3 + c * 2, j, 0.08 + c * 0.8, BONE);
  }
}
/** Out from between his palms the toll goes over the field: fire on its crest, the ground lifted under it. */
export function knellFire(s: Brood, o: Omen, at: Spot, a: number): void {
  const [x, z] = at;
  const y = groundY(x, z);
  blaze(s, at, a, o.seed + 30, { rx: 0.4, rz: 3.6, high: 13, out: 0.7, hang: 0.06, fall: 0.5, yaw: o.yaw });
  blaze(s, at, a, o.seed + 31, { rx: 1.2, rz: 5, high: 7, out: 1.4, hang: 0.05, fall: 0.4, yaw: o.yaw });
  if (a < 0.4) s.air.glow(x, y + 5.2, z, 7, SOUL, 2 * (1 - a / 0.4));
  embers(s, at, a, 24, 15, 1, o.seed + 700);
  if (brokeAt(o, a) >= 0) return;
  for (const k of KNELL_WAVE.tolls.keys()) tollRing(s, o, at, k, a - KNELL_WAVE.tolls[k]);
}
/** What lies under his field burns: it stands in the pit while the ground is up, and is driven out when it falls. */
export function pitFire(s: Brood, o: Omen, a: number): void {
  const { heave, slam, long, wide, crumbles } = UPROOT;
  const h = a - heave;
  const b = a - slam;
  if (h > 0 && b < 0) {
    const low = Math.min(1, h * 6);
    blaze(s, [o.x, o.z], h, o.seed, {
      rx: wide * 0.6,
      rz: long * 0.72,
      high: 6.5,
      out: 1,
      hang: 0.35,
      fall: 0.6,
      yaw: o.yaw,
    });
    for (let i = 0; i < 26; i++) {
      const j = o.seed + i * 3;
      const at = aheadOf(o, (dice(j, 1) - 0.5) * long * 1.8, (dice(j, 2) - 0.5) * wide * 1.7);
      const tall = (4.5 + 5 * dice(j, 3)) * low * (0.75 + 0.25 * Math.sin(a * 17 + i));
      s.air.jet(at[0], o.y - 1.6, at[1], 0, 1, 0, tall, 2.6, SOUL, j, 0.12);
    }
    s.air.glow(o.x, o.y + 0.5, o.z, 11, SOUL, 1.1 * low);
  }
  if (b <= 0) return;
  blaze(s, [o.x, o.z], b, o.seed + 1, { rx: wide, rz: long, high: 8.5, out: 4, hang: 0.06, fall: 0.42, yaw: o.yaw });
  for (const k of [-0.7, 0, 0.7]) embers(s, aheadOf(o, k * long), b, 22, 18, 1.3, o.seed + 300 + k * 100);
  for (let i = 0; i < 12; i++) {
    const turn = ((i + 0.5) / 12) * TAU;
    const [ahead, left] = [Math.cos(turn) * (long + 1.3), Math.sin(turn) * (wide + 1.6)];
    const lean = o.yaw + Math.atan2(left, ahead);
    const c = b - 0.03 - 0.12 * dice(o.seed, i);
    lance(s, aheadOf(o, ahead, left), lean, 6.5 + 3 * dice(o.seed, i + 20), c, crumbles - slam, o.seed + i * 13);
  }
}
