// Figure legs: split thigh and shin with rounded knee joint, knee guards, sculpted boots and bare feet.
import { lerp, noise3, smooth } from '@wc3dev/core';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import type { Paint, Prims } from './prims.ts';
import { legPart, SKIN, shinPart } from './rig.ts';

export type LegOpts = {
  col: Rgb;
  skin: Rgb;
  pants?: 'long' | 'torn' | 'shorts' | 'none';
  /** null: bare foot */
  boot?: Rgb | null;
  /** boot surface flag (default SKIN.leather) */
  bootSkin?: number;
  /** boot shaft height above the ankle */
  bootH?: number;
  /** optional knee guard / poleyn */
  kneePad?: Rgb | null;
  padSkin?: number;
  r?: number;
  seed?: number;
  /** colour of the boot's turned-down top (boots taller than 5 cm) */
  cuff?: Rgb | null;
};

/** Leg on side sx (+1 left): thigh (legPart) + rounded-joint shin and boot/foot (shinPart). */
export function leg(F: Prims, sx: number, o: LegOpts): void {
  const { col, skin, pants = 'long', r = 1, seed = 0 } = o;
  const up = legPart(sx);
  const lo = shinPart(sx);
  const hp = F.J.hip(sx);
  const kn = F.J.kn(sx);
  const an = F.J.an(sx);
  const cut = pants === 'long' ? -9 : pants === 'none' ? 9 : pants === 'shorts' ? kn[1] + 0.14 : kn[1] - 0.07;
  const jag = pants === 'torn' ? 0.05 : 0.008;
  const out: [number, number, number, number] = [0, 0, 0, 0];
  const paint: Paint = (x, y, z) => {
    const cloth = y + jag * noise3(x * 40 + seed, y * 40, z * 40) > cut;
    const c = cloth ? col : skin;
    out[0] = c[0];
    out[1] = c[1];
    out[2] = c[2];
    out[3] = cloth ? SKIN.cloth : SKIN.skin;
    return out;
  };
  F.TC(
    [
      [hp[0], hp[1] + 0.03, hp[2]],
      [kn[0], kn[1] - 0.022, kn[2]],
    ],
    (t) => r * (lerp(0.082, 0.059, t) + 0.005 * Math.sin(Math.PI * t)),
    up,
    paint,
    { tub: F.lo ? 2 : 7, rad: F.lo ? 5 : 10, seed, e: 0.06, cap0: true, cap1: true },
  );
  F.TC(
    [[kn[0], kn[1] + 0.022, kn[2]], an, [an[0], 0.035, an[2] + 0.01]],
    (t) => r * (0.058 + 0.009 * Math.sin(Math.PI * Math.min(1, t / 0.55)) - 0.017 * smooth(0.5, 1, t)),
    lo,
    paint,
    { tub: F.lo ? 2 : 7, rad: F.lo ? 5 : 9, seed: seed + 1, e: 0.06, cap0: true, cap1: false },
  );
  const kCol = pants === 'none' ? skin : col;
  const kSkin = pants === 'none' ? SKIN.skin : SKIN.cloth;
  F.fine(() => F.B([0.057 * r, 0.056 * r, 0.057 * r], kn, up, kCol, kSkin, 0.02, [8, 6]));
  legTrim(F, sx, o, cut);
  foot(F, sx, o);
}

function legTrim(F: Prims, sx: number, o: LegOpts, cut: number): void {
  const { col, pants = 'long', r = 1, kneePad = null, seed = 0 } = o;
  const lo = shinPart(sx);
  const kn = F.J.kn(sx);
  if (pants === 'torn' || pants === 'shorts') {
    const rag = { jag: pants === 'torn' ? 0.07 : 0.015, seg: 9, rows: 2, seed: seed + 9 };
    F.fine(() =>
      F.rag(0.064 * r, 0.068 * r, pants === 'torn' ? 0.08 : 0.05, [kn[0], cut + 0.05, kn[2] + 0.005], lo, col, rag),
    );
  }
  if (kneePad) {
    const pSkin = o.padSkin ?? SKIN.metal;
    // sculpted shield-shaped poleyn knee plate (hugging the kneecap, not a round sphere)
    F.fine(() =>
      F.D(
        (v) => {
          const point = 1 - 0.35 * Math.max(0, -v.y);
          const ridge = 1 + 0.25 * Math.max(0, 1 - Math.abs(v.x) * 2.5);
          v.set(v.x * 0.054 * r * point, v.y * 0.064 * r, Math.max(v.z, -0.3) * 0.026 * r * ridge);
        },
        [kn[0], kn[1] + 0.004, kn[2] + 0.044],
        lo,
        kneePad,
        pSkin,
        [10, 7],
      ),
    );
  }
}

function foot(F: Prims, sx: number, o: LegOpts): void {
  const { skin, boot = F.C.dark, bootSkin = SKIN.leather, bootH = 0.12, r = 1, cuff = null } = o;
  const P = shinPart(sx);
  const an = F.J.an(sx);
  if (!boot) {
    F.B([0.046 * r, 0.038, 0.11], [an[0], 0.038, an[2] + 0.045], P, skin, SKIN.skin, 0.12, [8, 6]);
    return;
  }
  if (bootH > 0.05) bootShaft(F, an, bootH, P, boot, cuff ?? boot, bootSkin, o.padSkin ?? bootSkin, r);
  F.D(bootShape(r), [an[0], 0.048, an[2] + 0.046], P, boot, bootSkin, [12, 8]);
  const sole: Rgb = [boot[0] * 0.42, boot[1] * 0.42, boot[2] * 0.42];
  F.fine(() => {
    F.B([0.058 * r, 0.011, 0.128], [an[0], 0.011, an[2] + 0.05], P, sole, SKIN.leather, 0.02, [10, 5]);
    F.box(0.084 * r, 0.028, 0.058, [an[0], 0.018, an[2] - 0.032], P, sole, [0, 0, 0], SKIN.leather);
  });
}

/** Boot shaft over the shin with sculpted calf curve and a turned-down / trimmed top cuff. */
function bootShaft(
  F: Prims,
  an: Vec3,
  bootH: number,
  P: number,
  boot: Rgb,
  fold: Rgb,
  bSkin: number,
  cSkin: number,
  r: number,
): void {
  const top = an[1] + bootH;
  const pts: Vec3[] = [
    [an[0], top, an[2] + 0.008],
    [an[0], an[1] + bootH * 0.45, an[2] + 0.004],
    [an[0], 0.05, an[2] + 0.008],
  ];
  F.T(pts, (t) => r * (0.078 + 0.006 * Math.sin(Math.PI * t) - 0.015 * t), P, boot, bSkin, {
    tub: 4,
    rad: 9,
    lump: 0.02,
    cap0: false,
    cap1: false,
  });
  const ring: Vec3[] = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return [an[0] + Math.sin(a) * 0.078 * r, top - 0.015, an[2] + 0.008 + Math.cos(a) * 0.078 * r];
  });
  F.fine(() => F.T(ring, 0.017, P, fold, cSkin, { tub: 12, rad: 5, lump: 0.05, closed: true }));
}

/** Foot of a boot: narrower tapered toe cap, flat sole; half extents 0.055 × 0.048 × 0.122 m (× r across). */
const bootShape =
  (r: number) =>
  (v: THREE.Vector3): void => {
    const toe = Math.max(0, v.z);
    const x = v.x * (1 - 0.24 * toe) * 0.055 * r;
    const y = Math.max(v.y, -0.75) * (1 - 0.32 * toe * (v.y > 0 ? 1 : 0)) * 0.048;
    v.set(x, y, v.z * 0.122);
  };
