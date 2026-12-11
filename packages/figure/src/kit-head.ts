// Plate-armour kit, head: closed great helm (pointed front, crest ridge, raised brow band, T-visor slit with glowing
// eyes, cheek plates) and ridged curling horns. Rest-pose figure space, head part.
import type { Vec3 } from '@wc3dev/procgeo';
import { horn, type KitLook, plate } from './kit-core.ts';
import { taper } from './plate.ts';
import type { Prims } from './prims.ts';
import { PART } from './rig.ts';

/** Great helm: half width / depth, bottom and crown heights, horn scale (0: no horns). */
export interface HelmKit {
  rx?: number;
  rz?: number;
  y0?: number;
  y1?: number;
  horns?: number;
}

const H = PART.head;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Cylinder rising into a dome: v 0..0.55 the wall, then the crown. */
const helmProf =
  (y0: number, ym: number, y1: number) =>
  (v: number): readonly [number, number] => {
    if (v < 0.55) return [lerp(y0, ym, v / 0.55), lerp(0.93, 1, v / 0.55)];
    const b = ((v - 0.55) / 0.45) * 1.45;
    return [ym + (y1 - ym) * Math.sin(b), Math.cos(b)];
  };

/** Closed great helm with a T-shaped visor slit; `horns` scales the curled horns. */
export function greatHelm(F: Prims, L: KitLook, o: HelmKit = {}): void {
  const { rx = 0.118, rz = 0.13, y0 = 1.51, y1 = 1.84, horns = 1 } = o;
  const ym = lerp(y0, y1, 0.6);
  const ridge = 0.13;
  plate(F, L, { prof: helmProf(y0, ym, y1), rx, rz, a0: -Math.PI, a1: Math.PI, ridge, nu: 24, nv: 12 }, H);
  const eye = ym - 0.035;
  const brow = { prof: taper(eye + 0.016, 1.045, eye + 0.05, 1.035), rx, rz, a0: -1.35, a1: 1.35, ridge: ridge * 0.95 };
  plate(F, L, { ...brow, nv: 2, nu: 12, thick: 0.01 }, H);
  for (const sx of [-1, 1]) {
    const cheek = {
      prof: taper(y0 + 0.01, 1.06, eye - 0.02, 1.03),
      rx,
      rz,
      a0: sx * 0.75 - 0.55,
      a1: sx * 0.75 + 0.55,
    };
    plate(F, L, { ...cheek, nv: 3, nu: 6, ridge: 0.04 }, H);
  }
  visor(F, L, rz * (1 + ridge), eye);
  // crest: a raised spine from the brow over the crown to the nape
  const crest: Vec3[] = [];
  for (let i = 0; i <= 8; i++) {
    const b = -0.15 + (i / 8) * (Math.PI + 0.1);
    crest.push([0, ym + (y1 - ym + 0.012) * Math.sin(b), (rz + 0.01) * Math.cos(b) * (b < 0.4 ? 1 + ridge : 1)]);
  }
  F.T(crest, 0.011, H, L.edge, L.ids.metal, { tub: 14, rad: 5, lump: 0, sx: 0.55, sz: 1 });
  if (horns > 0) {
    for (const sx of [-1, 1]) helmHorn(F, L, sx, rx, ym, horns);
  }
}

/** T slit at the front (front surface depth zf): dark slot, glowing eyes behind it, breathing slit down the middle. */
function visor(F: Prims, L: KitLook, zf: number, y: number): void {
  const slope = 0.33;
  for (const sx of [-1, 1]) {
    const c: Vec3 = [sx * 0.04, y, zf - slope * 0.04 - 0.002];
    F.box(0.08, 0.016, 0.014, c, H, L.dark, [0, sx * slope, 0], L.ids.metal);
    F.fine(() => {
      const e: Vec3 = [sx * 0.035, y, c[2] + 0.004];
      F.box(0.026, 0.008, 0.01, e, H, L.glow, [0, sx * slope, 0], L.ids.eye);
    });
  }
  F.box(0.012, 0.085, 0.016, [0, y - 0.05, zf - 0.004], H, L.dark, [-0.05, 0, 0], L.ids.metal);
}

function helmHorn(F: Prims, L: KitLook, sx: number, rx: number, y: number, k: number): void {
  const pts: Vec3[] = [
    [sx * rx * 0.86, y + 0.02, -0.01],
    [sx * (rx + 0.07 * k), y + 0.05 * k, -0.02],
    [sx * (rx + 0.13 * k), y + 0.13 * k, -0.045],
    [sx * (rx + 0.14 * k), y + 0.24 * k, -0.055],
    [sx * (rx + 0.1 * k), y + 0.32 * k, -0.025],
    [sx * (rx + 0.05 * k), y + 0.35 * k, 0.03],
  ];
  horn(F, L, pts, 0.05 * k, H);
}
