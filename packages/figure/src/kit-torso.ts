// Plate-armour kit, torso: layered V-chevron chestPlate (breast, pectoral, abdominal lames, back plate), neckGuard,
// belt with a skull buckle, side thighLames and a tattered front tabard. Rest-pose figure space (1.8 m standard
// figure).
import type { Vec3 } from '@wc3dev/procgeo';
import { type KitLook, plate } from './kit-core.ts';
import { taper } from './plate.ts';
import type { Prims } from './prims.ts';
import { PART } from './rig.ts';

/** Cuirass size: half width and depth at the chest (m), chest top and waist heights. */
export interface CuirassKit {
  w?: number;
  d?: number;
  top?: number;
  waist?: number;
  /** abdominal lames under the breastplate */
  lames?: number;
}

const T = PART.torso;
/** pointed lower edge: v starts `k` higher at the sides than at the centre */
const chevron =
  (k: number) =>
  (u: number): number =>
    k * Math.abs(2 * u - 1);

/** Breastplate with a centre ridge, an overlapping pectoral plate, abdominal lames and a back plate. */
export function chestPlate(F: Prims, L: KitLook, o: CuirassKit = {}): void {
  const { w = 0.2, d = 0.16, top = 1.47, waist = 1.12, lames = 2 } = o;
  const chest = (v: number): readonly [number, number] => [
    waist + (top - waist) * v,
    0.88 + 0.12 * Math.sin(Math.PI * (0.35 + 0.6 * v)),
  ];
  plate(F, L, { prof: chest, rx: w, rz: d, a0: -1.3, a1: 1.3, ridge: 0.09, v0: chevron(0.18), thick: 0.016 }, T);
  plate(F, L, { prof: chest, rx: w * 1.02, rz: d * 0.98, a0: Math.PI - 1.35, a1: Math.PI + 1.35, thick: 0.014 }, T);
  // pectoral: a second, shorter plate over the upper chest with its own chevron edge
  const pec = (v: number): readonly [number, number] => [top - 0.17 + 0.17 * v, 1.04 + 0.04 * Math.sin(Math.PI * v)];
  plate(F, L, { prof: pec, rx: w, rz: d, a0: -1.05, a1: 1.05, ridge: 0.1, v0: chevron(0.35), thick: 0.012 }, T);
  for (let i = 0; i < lames; i++) {
    const y1 = waist + 0.015 - i * 0.075;
    const band = taper(y1 - 0.09, 0.96 - i * 0.01, y1, 0.98 - i * 0.01);
    const z = d * (1.01 + i * 0.015);
    plate(F, L, { prof: band, rx: w * 0.94, rz: z, a0: -1.25, a1: 1.25, ridge: 0.06, v0: chevron(0.25), nv: 3 }, T);
  }
}

/** Collar of plate round the neck. */
export function neckGuard(F: Prims, L: KitLook, y = 1.45, r = 0.09): void {
  plate(F, L, { prof: taper(y, 1.25, y + 0.08, 0.95), rx: r, rz: r * 0.95, a0: -Math.PI, a1: Math.PI, nv: 3 }, T);
}

/** Leather belt with riveted steel plates and a skull buckle at the front (z = front of the waist). */
export function skullBelt(F: Prims, L: KitLook, y = 1.0, w = 0.19, d = 0.15): void {
  const ids = L.ids;
  F.rag(w + 0.012, w + 0.014, 0.075, [0, y + 0.038, 0], T, L.leather, { sz: d / w, seg: 20, rows: 1 }, ids.leather);
  for (const sx of [-1, 1]) {
    F.box(0.055, 0.06, 0.012, [sx * 0.085, y, d + 0.012], T, L.edge, [0, sx * 0.45, 0], ids.metal);
    F.box(0.04, 0.045, 0.012, [sx * 0.17, y, d * 0.55], T, L.plate, [0, sx * 1.2, 0], ids.metal);
  }
  skull(F, L, [0, y - 0.005, d + 0.03], 1, T);
}

/** Bone skull: cranium, brow, cheekbones, dark sockets (optionally glowing), nose hole and a toothed jaw. */
export function skull(F: Prims, L: KitLook, p: Vec3, s: number, part: number, glow = false): void {
  const [x, y, z] = p;
  const ids = L.ids;
  F.B([0.045 * s, 0.042 * s, 0.04 * s], [x, y + 0.014 * s, z], part, L.bone, ids.bone, 0.05, [10, 8]);
  F.B([0.034 * s, 0.022 * s, 0.026 * s], [x, y - 0.022 * s, z + 0.008 * s], part, L.bone, ids.bone, 0.05, [8, 6]);
  F.box(0.05 * s, 0.012 * s, 0.03 * s, [x, y - 0.042 * s, z + 0.01 * s], part, L.bone, [0, 0, 0], ids.bone);
  F.fine(() => {
    for (const sx of [-1, 1]) {
      const eye: Vec3 = [x + sx * 0.017 * s, y + 0.002 * s, z + 0.036 * s];
      F.B([0.012 * s, 0.011 * s, 0.008 * s], eye, part, glow ? L.glow : L.dark, glow ? ids.eye : ids.bone, 0, [6, 5]);
    }
    F.B([0.006 * s, 0.009 * s, 0.006 * s], [x, y - 0.016 * s, z + 0.038 * s], part, L.dark, ids.bone, 0, [5, 4]);
    for (let i = -2; i <= 2; i++) {
      F.box(0.007 * s, 0.009 * s, 0.006 * s, [x + i * 0.008 * s, y - 0.033 * s, z + 0.03 * s], part, L.bone);
    }
  });
}

/** Side tassets: `n` stacked lames over each thigh front, hung from the belt (torso part: they drape with the legs). */
export function thighLames(F: Prims, L: KitLook, y = 0.97, n = 3): void {
  for (const sx of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const y1 = y - i * 0.085;
      const band = taper(y1 - 0.11, 1.05 + i * 0.06, y1, 1 + i * 0.06);
      const o = { prof: band, rx: 0.095, rz: 0.1, a0: sx * 0.75 - 0.95, a1: sx * 0.75 + 0.95, nv: 3, ridge: 0.05 };
      plate(F, L, { ...o, v0: chevron(0.3) }, T, [sx * 0.105, 0, 0.02]);
    }
  }
}

/** Tattered cloth tabard hanging at the front from the belt down to about y1, ragged at the hem. */
export function tabard(F: Prims, L: KitLook, y0 = 0.98, y1 = 0.42, w = 0.14, d = 0.17): void {
  const rag = (u: number): number => 0.09 * Math.abs(Math.sin(u * 23.7)) + 0.05 * Math.abs(Math.sin(u * 51.3));
  const prof = (v: number): readonly [number, number] => [y1 + (y0 - y1) * v, 1 + 0.25 * (1 - v)];
  const folds = (u: number, v: number): number => 0.05 * (1 - v) * Math.sin(u * Math.PI * 5);
  const o = { prof, rx: w * 1.6, rz: d, a0: -0.55, a1: 0.55, v0: rag, bump: folds, thick: 0.006, bevel: 0.002 };
  plate(F, L, { ...o, nu: 20, nv: 6 }, T, [0, 0, 0], [0, 0, 0], [L.cloth, L.cloth, L.ids.cloth]);
}
