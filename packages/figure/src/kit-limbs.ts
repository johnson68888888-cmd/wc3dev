// Plate-armour kit, limbs: layered spiked pauldrons, rerebraces, vambraces with elbow cops, gauntlet cuffs, cuisses,
// knee cops, runed greaves and sabatons. Side sx: +1 left (+x), -1 right. Rest-pose figure space.
import type { Vec3 } from '@wc3dev/procgeo';
import { boneSpike, type KitLook, plate } from './kit-core.ts';
import { arc, taper } from './plate.ts';
import type { Prims } from './prims.ts';
import { armPart, forearmPart, JOINT, legPart, padPart, shinPart } from './rig.ts';

/** Pauldron: dome radius, lames under it, bone spikes along the crest, tilt of the dome axis off vertical (rad). */
export interface PauldronKit {
  r?: number;
  lames?: number;
  spikes?: number;
  spikeLen?: number;
  tilt?: number;
}

const rotZ = (p: Vec3, a: number): Vec3 => [
  p[0] * Math.cos(a) - p[1] * Math.sin(a),
  p[0] * Math.sin(a) + p[1] * Math.cos(a),
  p[2],
];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** scalloped lower rim: `n` notches across the plate */
const notch =
  (n: number, k: number) =>
  (u: number): number =>
    k * Math.max(0, Math.cos(u * Math.PI * 2 * n)) ** 6;

/** Domed shoulder plate with a notched rim, stacked lames and bone spikes along the top (shoulder-plate part: it
 *  takes part of the arm's swing, so a raised arm tilts it up rather than flipping it). */
export function spikedPauldron(F: Prims, L: KitLook, sx: number, o: PauldronKit = {}): void {
  const { r = 0.13, lames = 3, spikes = 3, spikeLen = 0.16, tilt = 0.32 } = o;
  const part = padPart(sx);
  const [x, y] = JOINT.sh(sx);
  const at: Vec3 = [x + sx * 0.02, y + 0.03, 0];
  const rot: Vec3 = [0, 0, -sx * tilt];
  const mid = (sx * Math.PI) / 2;
  const dome = { prof: arc(-0.25, 1.42, r * 0.85, 0), rx: r, rz: r * 1.05, a0: mid - 1.85, a1: mid + 1.85 };
  plate(F, L, { ...dome, v0: notch(4, 0.07), thick: 0.014, ridge: 0.04, nu: 16, nv: 9 }, part, at, rot);
  for (let i = 0; i < lames; i++) {
    const y1 = -0.035 - i * 0.045;
    const s = 1.02 + i * 0.035;
    const band = { prof: taper(y1 - 0.055, s * 1.04, y1, s), rx: r, rz: r * 1.05, a0: mid - 1.6, a1: mid + 1.6 };
    plate(F, L, { ...band, nv: 2, nu: 12, v0: notch(3, 0.25), thick: 0.01 }, part, at, rot);
  }
  F.fine(() => {
    for (let i = 0; i < spikes; i++) {
      const t = spikes === 1 ? 0.5 : i / (spikes - 1);
      const z = (t - 0.5) * r * 1.3;
      const base = add(at, rotZ([sx * r * 0.42, r * 0.66, z], -sx * tilt));
      const len = spikeLen * (1 - 0.35 * Math.abs(2 * t - 1));
      boneSpike(F, L, base, [sx * 0.55, 1, (t - 0.5) * 0.7], len, 0.024, part);
    }
  });
}

/** Upper-arm band under the pauldron (rerebrace), open at the armpit. */
export function rerebrace(F: Prims, L: KitLook, sx: number, r = 0.058): void {
  const [x] = JOINT.sh(sx);
  const mid = (sx * Math.PI) / 2;
  const o = { prof: taper(1.2, 1, 1.33, 1.08), rx: r, rz: r, a0: mid - 2.3, a1: mid + 2.3, nv: 3, ridge: 0.05 };
  plate(F, L, o, armPart(sx), [x + sx * 0.008, 0, -0.005]);
}

/** Forearm plate (open on the inside), elbow cop with a fan wing, flared gauntlet cuff and a knuckle plate. */
export function vambrace(F: Prims, L: KitLook, sx: number, r = 0.05): void {
  const part = forearmPart(sx);
  const [ex, ey, ez] = JOINT.el(sx);
  const [, wy] = JOINT.wr(sx);
  const mid = (sx * Math.PI) / 2;
  const arm = { prof: taper(wy + 0.06, 0.88, ey - 0.05, 1.08), rx: r, rz: r * 0.95, a0: mid - 2.6, a1: mid + 2.6 };
  plate(F, L, { ...arm, ridge: 0.06, nv: 5 }, part, [ex, 0, ez + 0.01]);
  const cop = { prof: arc(0, 1.35, r * 0.75, 0), rx: r * 0.95, rz: r * 0.95, a0: -2.2, a1: 2.2, thick: 0.01 };
  plate(F, L, { ...cop, nu: 10, nv: 5 }, part, [ex, ey - 0.005, ez - 0.03], [-Math.PI / 2, 0, 0]);
  const wing = { prof: taper(-0.04, 0.4, 0.04, 1.2), rx: r * 1.1, rz: r * 0.5, a0: mid - 0.9, a1: mid + 0.9, nv: 2 };
  plate(F, L, { ...wing, ridge: 0.15 }, part, [ex, ey - 0.01, ez - 0.035]);
  const cuff = { prof: taper(wy - 0.04, 1.1, wy + 0.04, 1.32), rx: r * 0.9, rz: r * 0.9, a0: -Math.PI, a1: Math.PI };
  plate(F, L, { ...cuff, a0: -Math.PI + 0.3, a1: Math.PI - 0.3, nv: 2 }, part, [ex, 0, ez + 0.02]);
  const [hx, hy, hz] = JOINT.hand(sx);
  F.fine(() => {
    F.box(0.05, 0.026, 0.07, [hx + sx * 0.012, hy - 0.005, hz + 0.01], part, L.plate, [0, 0, -sx * 0.25], L.ids.metal);
    F.box(0.054, 0.008, 0.074, [hx + sx * 0.014, hy + 0.012, hz + 0.01], part, L.edge, [0, 0, -sx * 0.25], L.ids.metal);
  });
}

/** Thigh plate over the front and outside of the thigh, with a ridge down the middle. */
export function cuisse(F: Prims, L: KitLook, sx: number, r = 0.08): void {
  const [x, , z] = JOINT.hip(sx);
  const [, ky] = JOINT.kn(sx);
  const o = { prof: taper(ky + 0.07, 0.92, 0.9, 1.05), rx: r, rz: r * 0.95, a0: sx * 0.6 - 1.6, a1: sx * 0.6 + 1.6 };
  plate(F, L, { ...o, ridge: 0.08 }, legPart(sx), [x, 0, z + 0.005]);
}

/** Knee cop: a domed cap over the front of the knee with a fan on the outside, on the thigh part. */
export function kneeCop(F: Prims, L: KitLook, sx: number, r = 0.075): void {
  const [x, y, z] = JOINT.kn(sx);
  const cop = { prof: arc(-0.9, 1.0, r * 0.75, y + 0.01), rx: r, rz: r, a0: -1.45, a1: 1.45, thick: 0.012 };
  plate(F, L, { ...cop, nu: 12, nv: 7, ridge: 0.08 }, legPart(sx), [x, 0, z + 0.004]);
  const fan = { prof: taper(y - 0.05, 0.7, y + 0.05, 1.05), rx: r * 1.08, rz: r * 0.75, a0: sx * 1.5 - 0.6 };
  plate(F, L, { ...fan, a1: sx * 1.5 + 0.6, nv: 2, ridge: 0.12 }, legPart(sx), [x, 0, z]);
}

/** Sabaton: a shell over the foot from the heel to the toe with two lames over the instep (shin part). */
export function sabaton(F: Prims, L: KitLook, sx: number, w = 0.052): void {
  const part = shinPart(sx);
  const [x] = JOINT.an(sx);
  const top = { rx: w, rz: w * 1.05, a0: Math.PI - 1.65, a1: Math.PI + 1.65, thick: 0.01 };
  plate(
    F,
    L,
    { ...top, prof: taper(-0.05, 1, 0.16, 0.5), nv: 5, nu: 10, ridge: 0.06 },
    part,
    [x, 0.022, 0],
    [Math.PI / 2, 0, 0],
  );
  for (let i = 0; i < 2; i++) {
    const lame = { ...top, prof: taper(0.02 + i * 0.04, 1.1 - i * 0.12, 0.06 + i * 0.04, 1.06 - i * 0.12) };
    plate(F, L, { ...lame, nv: 1, nu: 8, thick: 0.008 }, part, [x, 0.024 + 0.006 * (1 - i), 0], [Math.PI / 2, 0, 0]);
  }
}

/** Shin greave (open at the calf) with a glowing rune strip down the front. */
export function greave(F: Prims, L: KitLook, sx: number, r = 0.062, runes = true): void {
  const part = shinPart(sx);
  const [x, ky, z] = JOINT.kn(sx);
  const [, ay] = JOINT.an(sx);
  const o = { prof: taper(ay - 0.01, 1.05, ky - 0.06, 1.08), rx: r, rz: r * 1.05, a0: -2.5, a1: 2.5, ridge: 0.1 };
  plate(F, L, { ...o, nv: 6 }, part, [x, 0, z - 0.005]);
  if (runes) {
    F.fine(() => {
      const h = ky - ay - 0.16;
      const front: Vec3 = [x, ay + 0.07 + h / 2, z + r * 1.17];
      F.box(0.022, h + 0.02, 0.006, front, part, L.dark, [-0.08, 0, 0], L.ids.metal);
      F.box(0.01, h, 0.006, [x, front[1], front[2] + 0.003], part, L.glow, [-0.08, 0, 0], L.ids.glow);
    });
  }
}
