// Hero gear: the ember lantern at the hip, the bolt case and the arbalest (rig part 6, hanging down the right arm).
import { type Figure, JOINT, WEAPON_PART as W } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { HCOL, HSKIN as K } from './hero-look.ts';

/** Watchman's lantern hanging from the belt on the left hip: cap, cage, glowing core. */
export function lantern(F: Figure): void {
  const x = 0.215;
  const y = 0.83;
  const z = 0.07;
  F.T(
    [
      [x - 0.01, 0.97, z - 0.01],
      [x, y + 0.11, z],
    ],
    0.006,
    0,
    HCOL.brass,
    K.metal,
    { tub: 2, rad: 4, lump: 0 },
  );
  F.put(new THREE.ConeGeometry(0.05, 0.05, 8), [x, y + 0.075, z], 0, HCOL.plate, [0, 0, 0], K.metal);
  F.put(new THREE.CylinderGeometry(0.045, 0.04, 0.015, 8), [x, y - 0.06, z], 0, HCOL.plate, [0, 0, 0], K.metal);
  F.B([0.03, 0.05, 0.03], [x, y, z], 0, HCOL.ember, K.glow, 0, [10, 8]);
  F.fine(() => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const dx = Math.sin(a) * 0.042;
      const dz = Math.cos(a) * 0.042;
      F.beam([x + dx, y + 0.055, z + dz], [x + dx, y - 0.055, z + dz], 0.007, 0.007, 0, HCOL.brass, K.metal);
    }
  });
}

/** Bolt case on the right hip, tilted back, with fletched bolts. */
export function boltCase(F: Figure): void {
  const a: Vec3 = [-0.2, 0.72, -0.04];
  const b: Vec3 = [-0.235, 1.08, -0.12];
  F.T([a, b], (t) => 0.04 + 0.008 * t, 0, HCOL.leather, K.leather, { tub: 3, rad: 8, lump: 0.02 });
  F.fine(() => {
    F.T([lerp3(a, b, 0.25), lerp3(a, b, 0.3)], 0.05, 0, HCOL.brass, K.metal, BAND);
    F.T([lerp3(a, b, 0.85), lerp3(a, b, 0.9)], 0.051, 0, HCOL.brass, K.metal, BAND);
    for (let i = 0; i < 5; i++) {
      const o: Vec3 = [b[0] + ((i % 3) - 1) * 0.018, b[1], b[2] + (i > 2 ? 0.015 : -0.01)];
      F.T([o, [o[0] - 0.012, o[1] + 0.11, o[2] - 0.03]], 0.006, 0, HCOL.wood, K.cloth, { tub: 1, rad: 3, lump: 0 });
      F.box(0.003, 0.05, 0.022, [o[0] - 0.01, o[1] + 0.085, o[2] - 0.024], 0, HCOL.cloak, [0.27, 0, 0]);
    }
  });
}
const BAND = { tub: 1, rad: 8, lump: 0, cap0: false, cap1: false } as const;
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Right hand grip x / z (rest pose; the stock runs through the fist); the arbalest hangs muzzle down (-y). */
const X = JOINT.hand(-1)[0];
const Z = JOINT.hand(-1)[2] - 0.006;

/** Heavy arbalest: shoulder stock with brass bands and glowing runes, layered recurve prod, stirrup, loaded bolt. */
export function arbalest(F: Figure): void {
  const h = F.J.hand(-1)[1];
  F.box(0.055, 0.2, 0.085, [X, h + 0.16, Z - 0.03], W, HCOL.wood, [0.28, 0, 0]);
  F.box(0.04, 0.1, 0.05, [X, h + 0.04, Z - 0.005], W, HCOL.wood, [0.12, 0, 0]);
  F.box(0.05, 0.56, 0.06, [X, h - 0.27, Z + 0.01], W, HCOL.wood);
  F.box(0.03, 0.5, 0.012, [X, h - 0.3, Z + 0.045], W, HCOL.plate, [0, 0, 0], K.metal);
  prod(F, h);
  F.fine(() => {
    for (const y of [h - 0.08, h - 0.36, h - 0.52])
      F.box(0.058, 0.02, 0.068, [X, y, Z + 0.01], W, HCOL.brass, [0, 0, 0], K.metal);
    for (const sx of [-1, 1])
      for (let i = 0; i < 3; i++)
        F.box(0.004, 0.035, 0.012, [X + sx * 0.026, h - 0.15 - i * 0.07, Z + 0.01], W, HCOL.ember, [0, 0, 0], K.glow);
    stirrup(F, h);
    bolt(F, h);
    F.T(
      [
        [X - 0.035, h - 0.06, Z - 0.01],
        [X - 0.07, h - 0.06, Z - 0.01],
      ],
      0.012,
      W,
      HCOL.plate,
      K.metal,
      BAND,
    );
    F.box(0.012, 0.012, 0.05, [X - 0.075, h - 0.06, Z + 0.01], W, HCOL.wood);
  });
}

/** Two-layer recurve prod (steel over a brass backing) with its string drawn to the nut. */
function prod(F: Figure, h: number): void {
  const y0 = h - 0.5;
  const limb = (k: number, dz: number): Vec3[] => [
    [X - 0.36 * k, y0 + 0.06 * k, Z + dz - 0.02],
    [X - 0.3 * k, y0 + 0.08 * k, Z + dz],
    [X - 0.15 * k, y0 + 0.03 * k, Z + dz],
    [X, y0, Z + dz],
    [X + 0.15 * k, y0 + 0.03 * k, Z + dz],
    [X + 0.3 * k, y0 + 0.08 * k, Z + dz],
    [X + 0.36 * k, y0 + 0.06 * k, Z + dz - 0.02],
  ];
  const r = (t: number): number => 0.024 - 0.012 * Math.abs(t - 0.5);
  F.T(limb(1, 0.012), r, W, HCOL.plate, K.metal, { tub: 14, rad: 6, lump: 0, sz: 0.55 });
  F.fine(() => {
    F.T(limb(0.82, -0.008), (t) => r(t) * 0.8, W, HCOL.brass, K.metal, { tub: 12, rad: 5, lump: 0, sz: 0.5 });
    for (const sx of [-1, 1])
      F.beam([X + sx * 0.355, y0 + 0.065, Z + 0.0], [X, h - 0.2, Z + 0.03], 0.006, 0.006, W, [0.55, 0.52, 0.45]);
  });
}

/** Foot stirrup at the muzzle, for spanning the heavy prod. */
function stirrup(F: Figure, h: number): void {
  const pts: Vec3[] = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return [X + Math.sin(a) * 0.045, h - 0.62 + Math.cos(a) * 0.05 - 0.02, Z + 0.01];
  });
  F.T(pts, 0.008, W, HCOL.plate, K.metal, { tub: 12, rad: 4, lump: 0, closed: true });
}

/** The loaded bolt on the rail; its head glows (charged shots brighten it). */
function bolt(F: Figure, h: number): void {
  F.T(
    [
      [X, h - 0.2, Z + 0.06],
      [X, h - 0.6, Z + 0.06],
    ],
    0.007,
    W,
    HCOL.wood,
    K.cloth,
    { tub: 1, rad: 4, lump: 0 },
  );
  F.put(
    new THREE.ConeGeometry(0.016, 0.06, 6).rotateX(Math.PI),
    [X, h - 0.63, Z + 0.06],
    W,
    HCOL.ember,
    [0, 0, 0],
    K.glow,
  );
}
