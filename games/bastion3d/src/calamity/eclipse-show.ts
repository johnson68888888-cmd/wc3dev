// The fallen emperor's lesser moves on screen: the air he cuts comes apart like glass, mirrors stand up out of the
// ground, the blades of his wings fly out and home again, and where he leaps from only a broken reflection stays.
import { CLEAVE, NIGHT_RIFT, QUILLS, STAR_STEP } from '../data/calamity-eclipse.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { quillLane } from './eclipse-acts.ts';
import { brokeAt, dustWall, type OmenShow, plates, spent, TAU } from './show-kit.ts';

export const NIGHT_COLD: Tint = [0.62, 0.6, 1];
export const NIGHT_VIOLET: Tint = [0.34, 0.1, 0.85];
export const unit = (u: number): number => Math.min(1, Math.max(0, u));
/** Out of the ground with a jerk, a little past its height and back. */
export const jut = (t: number): number => (t <= 0 ? 0 : 1 - Math.exp(-t * 22) * Math.cos(t * 26));
/** World place `ahead` and `right` of where the record was made. */
export function from(o: Omen, ahead: number, right: number, turn = 0): [x: number, z: number] {
  const [s, c] = [Math.sin(o.yaw + turn), Math.cos(o.yaw + turn)];
  return [o.x + s * ahead - c * right, o.z + c * ahead + s * right];
}
/**
 * A blade of glass shot up out of the ground at (x, z), leaning `lean` towards `turn`; it bursts `stands` seconds on.
 */
export function glassThorn(
  s: Brood,
  x: number,
  z: number,
  turn: number,
  lean: number,
  long: number,
  a: number,
  stands: number,
  seed: number,
): void {
  if (a <= 0) return;
  const up = jut(a);
  const to = [Math.sin(turn) * Math.sin(lean), Math.cos(lean), Math.cos(turn) * Math.sin(lean)] as const;
  const y = groundY(x, z);
  const sunk = -long * (1 - up) - long * 0.12;
  s.glass.blade([x + to[0] * sunk, y + to[1] * sunk, z + to[2] * sunk], to, long, long * 0.24, {
    broken: a - stands,
    heat: 0.35 + 1.6 * Math.exp(-a * 5) + (a > stands - 0.15 ? 1 : 0),
    fling: 7,
    floor: y + 0.1,
    seed,
  });
}
/** The sheet of air under his cut hangs there for a moment, cracks, and falls. */
export const cleftShow: OmenShow = (s, o, a) => {
  if (a > 3.6) return;
  const { fan, reach, breaks } = CLEAVE;
  const n = 7;
  const near = 8;
  const long = reach - near;
  for (let i = 0; i < n; i++) {
    const b = a - 0.012 * i;
    if (b < 0) continue;
    const turn = o.yaw - fan + ((i + 0.5) / n) * 2 * fan;
    const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
    const r = near + long / 2;
    const y = o.y + 5.2 - 0.2 * i;
    const wide = 2 * r * Math.tan(fan / n) * 1.12;
    s.glass.panes.put(
      [o.x + dx * r, y, o.z + dz * r],
      [dz * wide, 0.25, -dx * wide],
      [dx * long, -1.6, dz * long],
      0.09,
      {
        broken: a - breaks - 0.02 * i,
        crack: unit(b / breaks) ** 2 * 1.4,
        heat: 0.5,
        fling: 8,
        side: -1,
        floor: o.y + 0.1,
        seed: o.seed + i * 11,
      },
    );
  }
  camShake(0.05 * Math.exp(-a * 9) + (a > breaks ? 0.03 * Math.exp(-(a - breaks) * 9) : 0));
  if (a < 0.7)
    for (let i = 0; i < 22; i++) {
      const turn = o.yaw - fan + (i / 21) * 2 * fan;
      const r = 5 + 9 * dice(i, 1) + spent(a * 6) * 2;
      const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
      s.dust(x, groundY(x, z) + 0.4, z, 1 + a * 2, i, 0.1 + a * 1.1, CLOD);
    }
};
/** The blade his full stone adds: upright, thin, gone as it arrives. */
export const sliverShow: OmenShow = (s, o, a) => {
  if (a > 3) return;
  const u = unit((a - 0.02) / 0.2);
  const [x, z] = from(o, 5 + (o.size - 5) * u, 0);
  const [dx, dz] = [Math.sin(o.yaw), Math.cos(o.yaw)];
  s.glass.blades.put([x, groundY(x, z) + 4.4, z], [dx * 2.6, -0.4, dz * 2.6], [0.4 * dz, 9.5, -0.4 * dx], 0.3, {
    broken: a - 0.24,
    crack: 1,
    heat: 2.4,
    fling: 9,
    floor: groundY(x, z) + 0.1,
    seed: o.seed,
  });
  if (a < 0.45) {
    const [fx, fz] = from(o, 4 + u * 3, 0);
    s.air.beam([fx, o.y + 0.15, fz], [x, groundY(x, z) + 0.15, z], 0.7, NIGHT_COLD, o.seed, a / 0.45);
  }
};
/** Mirror `k` of the row, `a` seconds after the cut. */
function mirror(s: Brood, o: Omen, k: number, a: number, cut: number): void {
  const { mirrors, over, stand, shuts, from: near, to } = NIGHT_RIFT;
  const t = a - (over * k) / mirrors;
  if (t <= 0) return;
  const back = o.path[0] === 1 && cut < 0;
  const d = near + ((to - near) * (k + 0.5)) / mirrors;
  const [x, z] = from(o, d, (k % 2 ? 0.5 : -0.5) * 0.9);
  const [tall, wide] = [6.4 + 2.2 * dice(o.seed + k, 1), 3.7 + 0.9 * dice(o.seed + k, 2)];
  const turn = o.yaw + (dice(o.seed + k, 3) - 0.5) * 0.7;
  const lands = over + stand + (shuts * (mirrors - k)) / mirrors;
  const fall = back ? unit((a - lands + 0.2) / 0.2) ** 2 : 0;
  const lean = 0.16 * (1 - unit(t * 3)) - 0.1 - fall * 1.42;
  const [sn, cs] = [Math.sin(lean), Math.cos(lean)];
  const up = [Math.sin(turn) * sn, cs, Math.cos(turn) * sn];
  const rise = jut(t) - 0.5;
  const y = groundY(x, z);
  const broken = cut >= 0 ? cut : a - (back ? lands : over + stand + 0.02 * k);
  s.glass.panes.put(
    [x + up[0] * tall * rise, y + up[1] * tall * rise + 0.2 * fall, z + up[2] * tall * rise],
    [Math.cos(turn) * wide, 0, -Math.sin(turn) * wide],
    [up[0] * tall, up[1] * tall, up[2] * tall],
    0.32,
    {
      broken,
      crack: unit((a - over - stand * 0.45) / (stand * 0.55)) ** 2,
      heat: 0.4 + 1.8 * Math.exp(-t * 6),
      fling: back ? 6 : 11,
      side: back ? 1 : k % 2 ? 1 : -1,
      floor: y + 0.1,
      seed: o.seed + k * 7,
    },
  );
  stirred(s, o, k, t, d);
  if (fall >= 1 && a - lands < 0.6) dustWall(s, x, z, 1.5, 3, a - lands, 8, 0.9, k * 31);
}
/** Earth thrown up by mirror `k`, `d` metres ahead. */
function stirred(s: Brood, o: Omen, k: number, t: number, d: number): void {
  const [x, z] = from(o, d, 0);
  s.hurl(x, z, 0.8, t, 4, 8, 0.8, o.seed + k * 40);
  if (t < 1)
    for (let i = 0; i < 4; i++) {
      const [px, pz] = from(o, d, (i - 1.5) * (1 + 2.4 * spent(t * 4)));
      s.dust(px, groundY(px, pz) + 0.5 + t, pz, 1.1 + 1.6 * t, k * 9 + i, 0.08 + t * 0.9, CLOD);
    }
}
export const riftShow: OmenShow = (s, o, a) => {
  if (a > 5) return;
  const cut = brokeAt(o, a);
  for (let k = 0; k < NIGHT_RIFT.mirrors; k++) mirror(s, o, k, a, cut);
  const run = unit(a / NIGHT_RIFT.over);
  if (a < 1.3 && cut < 0) {
    const [x, z] = from(o, NIGHT_RIFT.from - 1, 0);
    const [fx, fz] = from(o, NIGHT_RIFT.from + (NIGHT_RIFT.to - NIGHT_RIFT.from) * run, 0);
    s.air.beam(
      [x, groundY(x, z) + 0.12, z],
      [fx, groundY(fx, fz) + 0.12, fz],
      0.8,
      NIGHT_VIOLET,
      o.seed,
      0.1 + (a / 1.3) * 0.9,
    );
  }
  camShake(0.05 * Math.exp(-a * 6));
};
/** Seconds after the first throw at which pair `v` throws, and at which all of them are called home. */
const throwsAt = (v: number): number => Math.min(v, 2) * 0.12;
const HOME = 1.26;
function quill(s: Brood, o: Omen, v: number, i: number, a: number, cut: number): void {
  const t = a - throwsAt(v);
  if (t <= 0) return;
  const { turn, far } = quillLane(v, i);
  const side = i % 2 ? -1 : 1;
  const wing = from(o, -1.4, side * (4.5 + 1.2 * (i >> 1)));
  const [x, z] = from(o, far, 0, turn);
  const y = groundY(x, z);
  const high = o.y + 15.5 - 2.3 * v;
  const [dx, dy, dz] = [x - wing[0], y - high, z - wing[1]];
  const d = Math.hypot(dx, dy, dz);
  const to = [dx / d, dy / d, dz / d] as const;
  const u = unit(t / QUILLS.flight);
  const back = cut >= 0 ? 0 : unit((a - HOME - 0.02 * v) / 0.26) ** 1.6;
  if (back >= 1) return;
  const at = u * (1 - back);
  const long = 3.9 - 0.25 * v;
  // its point goes in and it stays in the slant it came with
  const root = d * at - long * 0.72;
  const quiver = u >= 1 ? 0.05 * Math.exp(-(t - QUILLS.flight) * 9) * Math.sin(t * 90) : 0;
  s.glass.blade(
    [wing[0] + to[0] * root, high + to[1] * root + quiver * 4, wing[1] + to[2] * root],
    [to[0], to[1], to[2]],
    long * (u < 1 || back > 0 ? 1.35 : 1),
    0.95,
    {
      broken: cut,
      heat: 0.5 + (u < 1 || back > 0 ? 1.8 : 1.3 * Math.exp(-(t - QUILLS.flight) * 4)),
      floor: y,
      seed: i + v,
    },
  );
  const hit = t - QUILLS.flight;
  if (hit > 0 && hit < 0.7) {
    s.hurl(x, z, 0.3, hit, 2, 7, 0.55, o.seed + v * 50 + i * 5);
    s.dust(x, y + 0.5 + hit, z, 1.2 + 2 * hit, i + v * 9, 0.1 + hit * 1.2, CLOD);
  }
}
export const quillsShow: OmenShow = (s, o, a) => {
  if (a > 4.5) return;
  const cut = brokeAt(o, a);
  for (let v = 0; v < o.size; v++) for (let i = 0; i < QUILLS.each * 2; i++) quill(s, o, v, i, a, cut);
  for (let v = 0; v < 3; v++) {
    const hit = a - throwsAt(v) - QUILLS.flight;
    if (hit > 0) camShake(0.035 * Math.exp(-hit * 9));
  }
};
/** He is gone; what stands there is his reflection, and it breaks. */
export const leapShow: OmenShow = (s, o, a) => {
  if (a > 3.6) return;
  for (const [k, turn] of [0.35, -0.9].entries()) {
    const [wide, tall] = [9 - 2 * k, 17 - 3 * k];
    const yaw = o.yaw + turn;
    s.glass.panes.put(
      [o.x, o.y + tall / 2, o.z],
      [Math.cos(yaw) * wide, 0, -Math.sin(yaw) * wide],
      [0, tall, 0],
      0.16,
      {
        broken: a - 0.16 - 0.05 * k,
        crack: unit(a / 0.1) * 1.5,
        heat: 1.2,
        fling: 7,
        side: k ? 1 : -1,
        floor: o.y + 0.1,
        seed: o.seed + k * 13,
      },
    );
  }
  dustWall(s, o.x, o.z, 1.5, 9, a, 26, 1.7, o.seed);
  plates(s, o.x, o.z, 3.4, a, 8, 2, o.seed);
  camShake(0.07 * Math.exp(-a * 7));
};
/** The ground under his point is a mirror: it cracks as one, caves in and flies up round him. */
export const craterShow: OmenShow = (s, o, a) => {
  if (a > 4.4) return;
  const r = STAR_STEP.r;
  const wide = r * 2.5;
  s.glass.panes.put([o.x, o.y + 0.3, o.z], [wide, 0, 0], [0, 0, -wide], 0.5, {
    broken: a - 0.1,
    crack: unit(a / 0.05) * 1.8,
    heat: 1.4,
    fling: 11,
    round: true,
    floor: o.y + 0.1,
    seed: o.seed,
  });
  for (let i = 0; i < 22; i++) {
    const j = o.seed + i * 3;
    const turn = ((i + 0.7 * dice(j, 1)) / 22) * TAU;
    const far = r * (0.55 + 0.62 * dice(j, 2));
    glassThorn(
      s,
      o.x + Math.sin(turn) * far,
      o.z + Math.cos(turn) * far,
      turn,
      0.3 + 0.45 * dice(j, 3),
      2.6 + 4.2 * dice(j, 4) ** 1.5,
      a - 0.03 - 0.05 * dice(j, 5),
      1 + 0.35 * dice(j, 6),
      j,
    );
  }
  plates(s, o.x, o.z, r * 1.2, a, 16, 2.9, o.seed + 5);
  s.hurl(o.x, o.z, r * 0.5, a, 26, 15, 1.5, o.seed);
  dustWall(s, o.x, o.z, r * 0.7, 11, a, 46, 2.4, o.seed);
  if (a < 0.3) s.air.glow(o.x, o.y + 1.5, o.z, 7, NIGHT_COLD, 1.5 * (1 - a / 0.3));
  camShake(0.13 * Math.exp(-a * 5));
  if (o.path[0]) cracks(s, o, a - STAR_STEP.cracks.wait, brokeAt(o, a));
};
/** Two lines of thorns, one to each hand. */
function cracks(s: Brood, o: Omen, b: number, cut: number): void {
  if (b <= 0 || (cut >= 0 && cut > b)) return;
  const { from: near, to } = STAR_STEP.cracks;
  for (let i = 0; i < 28; i++) {
    const side = i % 2 ? 1 : -1;
    const u = (i >> 1) / 14;
    const [x, z] = from(o, (dice(i, 1) - 0.5) * 1.7, side * (near + (to - near) * u));
    const t = b - 0.2 * u;
    glassThorn(s, x, z, o.yaw + (dice(i, 2) - 0.5) * 6, 0.35 * dice(i, 3), 2.4 + 2.8 * dice(i, 4), t, 0.8, i);
    if (t > 0 && t < 0.8) s.dust(x, groundY(x, z) + 0.4 + t, z, 1.2 + 2 * t, i, 0.1 + t, CLOD);
  }
  camShake(0.04 * Math.exp(-b * 6));
}
