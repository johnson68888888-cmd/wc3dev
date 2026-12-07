// Figure gear: detailed quiver, backpack and weapons anchored accurately at the right hand grip (muzzle -y).
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import type { Prims } from './prims.ts';
import { PART, SKIN, WEAPON_PART as W } from './rig.ts';

/** Weapon rest-space y-offsets from the right hand grip (J.hand(-1)): foregrip support spots and muzzle tips. */
export const WEAPON_ANCHOR = {
  crossbowFore: -0.24,
  rifleFore: -0.34,
  crossbowMuzzle: -0.58,
  rifleMuzzle: -0.98,
} as const;

export function quiver(F: Prims, o: { col?: Rgb; fl?: Rgb; trim?: Rgb; hip?: boolean }): void {
  const { col = F.C.leather, fl = F.C.white, trim = F.C.brass, hip = false } = o;
  const bot: Vec3 = hip ? [-0.24, 0.66, -0.14] : [0.09, 1.15, -0.17];
  const top: Vec3 = hip ? [-0.2, 0.96, -0.02] : [0.17, 1.61, -0.2];
  const rimA: Vec3 = hip ? [-0.21, 0.9, -0.045] : [0.155, 1.54, -0.195];
  F.T([bot, top], (t) => 0.034 + 0.013 * t, PART.torso, col, SKIN.leather, { tub: 4, rad: 7, lump: 0.03 });
  F.fine(() => {
    F.T([rimA, top], 0.051, PART.torso, trim, SKIN.metal, {
      tub: 2,
      rad: 7,
      lump: 0,
      cap0: false,
      cap1: false,
    });
    for (let i = 0; i < 4; i++) {
      const ox = (i - 1.5) * 0.011;
      const oz = (i % 2) * 0.014 - 0.007;
      const a: Vec3 = [top[0] + ox - 0.005, top[1] - 0.04, top[2] + oz];
      const b: Vec3 = [
        top[0] + ox * 1.2 + (hip ? 0.012 : 0.018),
        top[1] + 0.11,
        top[2] + oz * 1.2 + (hip ? 0.04 : -0.012),
      ];
      F.T([a, b], 0.006, PART.torso, F.C.wood, SKIN.leather, { tub: 1, rad: 4, lump: 0 });
      F.box(0.016, 0.032, 0.004, [b[0], b[1] - 0.01, b[2]], PART.torso, fl, [0, i * 0.8, 0], SKIN.cloth);
    }
  });
}

/** Field backpack with leather straps, brass clasps and optional bedroll on top. */
export function pack(F: Prims, o: { col?: Rgb; roll?: Rgb | null; trim?: Rgb }): void {
  const { col = F.C.leather, roll = null, trim = F.C.brass } = o;
  F.box(0.24, 0.27, 0.115, [0, 1.24, -0.2], PART.torso, col, [0.05, 0, 0], SKIN.leather);
  F.fine(() => {
    F.box(0.248, 0.07, 0.122, [0, 1.35, -0.205], PART.torso, col, [0.08, 0, 0], SKIN.leather);
    for (const sx of [-1, 1]) {
      F.box(0.022, 0.22, 0.014, [sx * 0.068, 1.24, -0.262], PART.torso, F.C.dark, [0.05, 0, 0], SKIN.leather);
      F.box(0.024, 0.02, 0.018, [sx * 0.068, 1.29, -0.264], PART.torso, trim, [0.05, 0, 0], SKIN.metal);
    }
  });
  if (roll) {
    F.T(
      [
        [-0.165, 1.43, -0.205],
        [0.165, 1.43, -0.205],
      ],
      0.052,
      PART.torso,
      roll,
      SKIN.cloth,
      { tub: 4, rad: 8, lump: 0.04 },
    );
  }
}

export type WeaponType = 'crossbow' | 'rifle' | 'club';
export type WeaponOpts = { wood?: Rgb; metal?: Rgb; brass?: Rgb; ornate?: boolean; glow?: Rgb | null };

/** Weapon anchored at the right hand grip J.hand(-1); barrel runs along -y, top sight +z. */
export function weapon(F: Prims, type: WeaponType, o: WeaponOpts): void {
  const { wood = F.C.wood, metal = F.C.steel, brass = F.C.brass, ornate = false, glow = null } = o;
  const g = F.J.hand(-1);
  if (type === 'crossbow') crossbow(F, g, wood, metal, brass, ornate, glow);
  else if (type === 'rifle') rifle(F, g, wood, metal, brass);
  else {
    F.T(
      [
        [g[0], g[1] + 0.08, g[2]],
        [g[0], g[1] - 0.5, g[2] + 0.02],
      ],
      (t) => 0.024 + 0.03 * t,
      W,
      wood,
      SKIN.cloth,
      { tub: 4, lump: 0.2 },
    );
  }
}

function crossbow(F: Prims, g: Vec3, wood: Rgb, metal: Rgb, brass: Rgb, ornate: boolean, glow: Rgb | null): void {
  const [X, H, Z] = g;
  const span = ornate ? 0.37 : 0.32;
  // contoured hardwood buttstock (+y = back into shoulder when aimed) + main tiller / forend (-y)
  F.box(0.042, 0.26, 0.078, [X, H + 0.13, Z - 0.015], W, wood, [0.16, 0, 0], SKIN.leather);
  F.box(0.048, 0.52, 0.058, [X, H - 0.21, Z + 0.004], W, wood, [0, 0, 0], SKIN.leather);
  // steel flight track & center mounting bracket
  F.box(0.028, 0.5, 0.022, [X, H - 0.22, Z + 0.038], W, metal, [0, 0, 0], SKIN.metal);
  F.box(0.068, 0.065, 0.074, [X, H - 0.44, Z + 0.01], W, brass, [0, 0, 0], SKIN.metal);
  // sweeping recurve steel prod (bow limbs)
  const bow: Vec3[] = [
    [X - span, H - 0.36, Z + 0.012],
    [X - span * 0.55, H - 0.44, Z + 0.014],
    [X, H - 0.46, Z + 0.015],
    [X + span * 0.55, H - 0.44, Z + 0.014],
    [X + span, H - 0.36, Z + 0.012],
  ];
  F.T(bow, (t) => (ornate ? 0.026 : 0.022) - 0.01 * Math.abs(t - 0.5), W, metal, SKIN.metal, {
    tub: 10,
    rad: 6,
    lump: 0,
    sz: 0.55,
  });
  crossbowDetails(F, g, span, metal, brass, ornate, glow);
}

function crossbowDetails(
  F: Prims,
  g: Vec3,
  span: number,
  metal: Rgb,
  brass: Rgb,
  ornate: boolean,
  glow: Rgb | null,
): void {
  const [X, H, Z] = g;
  F.fine(() => {
    // taut bowstring drawn to lock nut + loaded feathered bolt
    F.beam([X - span * 0.96, H - 0.36, Z + 0.015], [X, H - 0.16, Z + 0.032], 0.006, 0.006, W, F.C.white);
    F.beam([X + span * 0.96, H - 0.36, Z + 0.015], [X, H - 0.16, Z + 0.032], 0.006, 0.006, W, F.C.white);
    F.beam([X, H - 0.15, Z + 0.052], [X, H - 0.56, Z + 0.052], 0.011, 0.011, W, F.C.wood, SKIN.leather);
    F.box(0.022, 0.048, 0.012, [X, H - 0.57, Z + 0.052], W, metal, [0, 0, 0], SKIN.metal);
    // buttplate, trigger guard & front stirrup
    F.box(0.044, 0.016, 0.082, [X, H + 0.258, Z - 0.034], W, brass, [0.16, 0, 0], SKIN.metal);
    F.box(0.016, 0.065, 0.035, [X, H - 0.04, Z - 0.032], W, brass, [0, 0, 0], SKIN.metal);
    F.T(
      [
        [X - 0.05, H - 0.47, Z + 0.01],
        [X - 0.04, H - 0.54, Z + 0.01],
        [X + 0.04, H - 0.54, Z + 0.01],
        [X + 0.05, H - 0.47, Z + 0.01],
      ],
      0.007,
      W,
      metal,
      SKIN.metal,
      { tub: 6, rad: 4, lump: 0 },
    );
    if (ornate) {
      for (const sx of [-1, 1]) {
        F.box(0.032, 0.04, 0.024, [X + sx * span, H - 0.35, Z + 0.014], W, brass, [0, 0, sx * 0.3], SKIN.metal);
      }
      if (glow) F.B([0.018, 0.038, 0.016], [X, H - 0.26, Z + 0.058], W, glow, SKIN.glow, 0, [7, 5]);
    }
  });
}

function rifle(F: Prims, g: Vec3, wood: Rgb, metal: Rgb, brass: Rgb): void {
  const [X, H, Z] = g;
  const gun = F.C.gunmetal;
  // sculpted buttstock (+y into shoulder) and slim wooden forend (-y down to -0.48)
  F.box(0.044, 0.29, 0.086, [X, H + 0.145, Z - 0.012], W, wood, [0.1, 0, 0], SKIN.leather);
  F.box(0.04, 0.48, 0.052, [X, H - 0.22, Z - 0.004], W, wood, [0, 0, 0], SKIN.leather);
  // long blued-steel marksman barrel & chamber
  F.T(
    [
      [X, H + 0.02, Z + 0.026],
      [X, H - 0.98, Z + 0.026],
    ],
    (t) => (t < 0.2 ? 0.019 : 0.013),
    W,
    gun,
    SKIN.metal,
    { tub: 4, rad: 7, lump: 0, cap0: false, cap1: false },
  );
  // telescopic brass-rimmed sniper scope
  F.T(
    [
      [X, H + 0.04, Z + 0.072],
      [X, H - 0.28, Z + 0.072],
    ],
    (t) => (t < 0.18 || t > 0.82 ? 0.021 : 0.015),
    W,
    metal,
    SKIN.metal,
    { tub: 5, rad: 7, lump: 0 },
  );
  rifleDetails(F, g, gun, brass);
}

function rifleDetails(F: Prims, g: Vec3, gun: Rgb, brass: Rgb): void {
  const [X, H, Z] = g;
  F.fine(() => {
    // brass buttplate, barrel bands, scope mounts, bolt handle and muzzle brake
    F.box(0.046, 0.016, 0.09, [X, H + 0.285, Z - 0.026], W, brass, [0.1, 0, 0], SKIN.metal);
    for (const dy of [-0.26, -0.44]) {
      F.box(0.048, 0.022, 0.064, [X, H + dy, Z + 0.006], W, brass, [0, 0, 0], SKIN.metal);
    }
    for (const dy of [-0.04, -0.2]) {
      F.box(0.022, 0.018, 0.042, [X, H + dy, Z + 0.05], W, brass, [0, 0, 0], SKIN.metal);
    }
    F.box(0.018, 0.05, 0.03, [X, H - 0.04, Z - 0.028], W, brass, [0, 0, 0], SKIN.metal);
    F.beam([X - 0.01, H - 0.02, Z + 0.032], [X - 0.055, H - 0.02, Z + 0.01], 0.01, 0.01, W, brass, SKIN.metal);
    F.T(
      [
        [X, H - 0.92, Z + 0.026],
        [X, H - 0.99, Z + 0.026],
      ],
      0.019,
      W,
      gun,
      SKIN.metal,
      { tub: 2, rad: 6, lump: 0 },
    );
    F.box(0.01, 0.036, 0.028, [X, H - 0.95, Z + 0.048], W, brass, [0, 0, 0], SKIN.metal);
  });
}
