// Figure armour and cloaks: capes (own rig part, bent by the pose), layered pauldrons, bracers, knee cops, gorget.
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import type { Prims } from './prims.ts';
import { armPart, CAPE_PART, CAPE_PIV, forearmPart, legPart, shinPart } from './rig.ts';

export type CapeOpts = {
  col: Rgb;
  /** inside colour (a second shell just within the first) */
  lining?: Rgb;
  /** length from the hinge, top and hem radius, front gap (rad), ragged hem, hem flare, fold count and depth */
  h?: number;
  r0?: number;
  r1?: number;
  open?: number;
  jag?: number;
  flare?: number;
  folds?: number;
  foldAmp?: number;
  seed?: number;
  /** aSkin flag of the cloth */
  skin?: number;
};

/** Long cape hanging from the shoulders at the back (CAPE_PART): the pose bends it with `cape` / `capeWave`. */
export function cape(F: Prims, o: CapeOpts): void {
  const { col, lining = col, h = 1.25, r0 = 0.2, r1 = 0.36, open = 3.2, jag = 0.06, flare = 0.05, seed = 3 } = o;
  const top: Vec3 = [0, CAPE_PIV[1], CAPE_PIV[2] + 0.07];
  const folds = { folds: o.folds ?? 9, foldAmp: o.foldAmp ?? 0.03 };
  const shell = { open, jag, flare, seed, sz: 0.62, seg: 36, rows: 7, skin: o.skin ?? 0, ...folds };
  F.rag(r0, r1, h, top, CAPE_PART, col, shell);
  F.fine(() => F.rag(r0 - 0.012, r1 - 0.014, h - 0.02, top, CAPE_PART, lining, { ...shell, open: open + 0.12 }));
}

export type PauldronOpts = {
  col: Rgb;
  /** rim colour of each plate */
  trim?: Rgb;
  /** number of overlapping plates (lames), size scale */
  lames?: number;
  s?: number;
  /** aSkin flag of plates and rims */
  skin?: number;
};

/** Domed plate: a sphere squashed into a shell open below; half extents sc. */
const dome =
  (sc: Vec3) =>
  (v: THREE.Vector3): void => {
    const y = Math.max(v.y, -0.3);
    v.set(v.x * sc[0], y * sc[1], v.z * sc[2]);
  };

/** Shoulder guard on side sx (+1 left): a domed cap and overlapping lames below it, each with a rim; on the arm. */
export function pauldron(F: Prims, sx: number, o: PauldronOpts): void {
  const { col, trim = col, lames = 3, s = 1, skin = 0 } = o;
  const P = armPart(sx);
  const sh = F.J.sh(sx);
  for (let i = 0; i < lames; i++) {
    const k = s * (1 + i * 0.06);
    const c: Vec3 = [sh[0] + sx * (0.02 + i * 0.02) * s, sh[1] + (0.02 - i * 0.04) * s, sh[2] - 0.005];
    const sc: Vec3 = [0.075 * k, (i === 0 ? 0.06 : 0.028) * k, 0.085 * k];
    const tilt = -sx * (0.5 + i * 0.15);
    F.D(dome(sc), c, P, col, skin, i === 0 ? [16, 10] : [14, 6], [0, 0, tilt]);
    F.fine(() => rim(F, c, sc, tilt, P, trim, skin));
  }
}

/** Rim tube around a dome's lower edge (y = -0.3 of its half height), turned like the dome. */
function rim(F: Prims, c: Vec3, sc: Vec3, tilt: number, P: number, col: Rgb, skin: number): void {
  const cs = Math.cos(tilt);
  const sn = Math.sin(tilt);
  const ry = Math.sqrt(1 - 0.09);
  const pts: Vec3[] = Array.from({ length: 10 }, (_, j) => {
    const a = (j / 10) * Math.PI * 2;
    const x = Math.sin(a) * ry * sc[0];
    const y = -0.3 * sc[1];
    return [c[0] + cs * x - sn * y, c[1] + sn * x + cs * y, c[2] + Math.cos(a) * ry * sc[2]];
  });
  F.T(pts, 0.008, P, col, skin, { tub: 14, rad: 4, lump: 0, closed: true });
}

export type BracerOpts = { col: Rgb; strap?: Rgb; skin?: number; strapSkin?: number };

/** Forearm guard on side sx: a tapered shell from below the elbow to the wrist with two straps. */
export function bracer(F: Prims, sx: number, o: BracerOpts): void {
  const { col, strap = col, skin = 0, strapSkin = skin } = o;
  const P = forearmPart(sx);
  const el = F.J.el(sx);
  const wr = F.J.wr(sx);
  const at = (t: number, dz = 0): Vec3 => [
    el[0] + (wr[0] - el[0]) * t,
    el[1] + (wr[1] - el[1]) * t,
    el[2] + (wr[2] - el[2]) * t + dz,
  ];
  F.T([at(0.18), at(0.95)], (t) => 0.056 - 0.008 * t, P, col, skin, { tub: 3, rad: 10, lump: 0.01 });
  F.fine(() => {
    for (const t of [0.35, 0.78]) F.T([at(t - 0.03), at(t + 0.03)], 0.06 - 0.006 * t, P, strap, strapSkin, BAND);
  });
}
const BAND = { tub: 1, rad: 10, lump: 0, cap0: false, cap1: false } as const;

/** Knee cop on side sx: a domed plate on the thigh end (stays over the joint when the shin bends), a shin fan. */
export function knee(F: Prims, sx: number, o: { col: Rgb; skin?: number }): void {
  const { col, skin = 0 } = o;
  const kn = F.J.kn(sx);
  F.D(
    dome([0.06, 0.06, 0.04]),
    [kn[0], kn[1] + 0.01, kn[2] + 0.05],
    legPart(sx),
    col,
    skin,
    [12, 8],
    [Math.PI / 2, 0, 0],
  );
  F.fine(() => F.B([0.05, 0.035, 0.015], [kn[0], kn[1] - 0.06, kn[2] + 0.07], shinPart(sx), col, skin, 0.02, [8, 5]));
}

/** Plate collar around the neck: two overlapping rings. */
export function gorget(F: Prims, o: { col: Rgb; trim?: Rgb; skin?: number }): void {
  const { col, trim = col, skin = 0 } = o;
  F.rag(0.1, 0.16, 0.08, [0, 1.53, 0.015], 0, col, { seg: 16, rows: 1, sz: 0.9, skin });
  F.fine(() => {
    const rim: Vec3[] = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return [Math.sin(a) * 0.16, 1.452, 0.015 + Math.cos(a) * 0.144];
    });
    F.T(rim, 0.007, 0, trim, skin, { tub: 16, rad: 4, lump: 0, closed: true });
  });
}
