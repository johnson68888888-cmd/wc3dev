// Figure gear: back gear (quiver, pack) and weapons modelled hanging down the right arm (muzzle -y).
import type { Rgb } from '@wc3dev/procgeo';
import type { Prims } from './prims.ts';
import { WEAPON_PART as W } from './rig.ts';

/** Right hand position in x / z (rest pose). */
const X = -0.17;
const Z = 0.06;

export function quiver(F: Prims, o: { col?: Rgb; fl?: Rgb }): void {
  const { col = F.C.leather, fl = F.C.white } = o;
  F.T(
    [
      [0.09, 1.18, -0.16],
      [0.16, 1.62, -0.19],
    ],
    0.045,
    0,
    col,
    0,
    { tub: 3, lump: 0.04 },
  );
  F.fine(() => {
    for (let i = 0; i < 4; i++) {
      const a = [0.14 + i * 0.008, 1.55, -0.18 + i * 0.012] as const;
      F.T([a, [0.17 + i * 0.01, 1.7, -0.2 + i * 0.015]], 0.008, 0, fl, 0, { tub: 1, rad: 3, lump: 0 });
    }
  });
}

/** Backpack with an optional bedroll on top. */
export function pack(F: Prims, o: { col?: Rgb; roll?: Rgb | null }): void {
  const { col = F.C.leather, roll = null } = o;
  F.box(0.26, 0.28, 0.12, [0, 1.25, -0.2], 0, col, [0.05, 0, 0]);
  if (roll)
    F.T(
      [
        [-0.17, 1.42, -0.2],
        [0.17, 1.42, -0.2],
      ],
      0.055,
      0,
      roll,
      0,
      { tub: 3, lump: 0.05 },
    );
}

export type WeaponType = 'crossbow' | 'rifle' | 'club';
export type WeaponOpts = { wood?: Rgb; metal?: Rgb; brass?: Rgb };

/** Weapon in the right hand; rotating the arm forward ~1.5 rad aims it along +z. */
export function weapon(F: Prims, type: WeaponType, o: WeaponOpts): void {
  const { wood = F.C.wood, metal = F.C.steel, brass = F.C.brass } = o;
  const h = F.J.hand(-1)[1];
  if (type === 'crossbow') crossbow(F, h, wood, metal, brass);
  else if (type === 'rifle') rifle(F, h, wood, metal, brass);
  else
    F.T(
      [
        [X, h + 0.08, Z],
        [X, h - 0.5, Z + 0.02],
      ],
      (t) => 0.025 + 0.03 * t,
      W,
      wood,
      0,
      { tub: 4, lump: 0.2 },
    );
}

function crossbow(F: Prims, h: number, wood: Rgb, metal: Rgb, brass: Rgb): void {
  F.box(0.05, 0.62, 0.07, [X, h - 0.16, Z], W, wood);
  F.box(0.035, 0.18, 0.06, [X, h + 0.15, Z - 0.02], W, wood, [0.25, 0, 0]);
  const bow = [
    [X - 0.32, h - 0.38, Z + 0.01],
    [X - 0.15, h - 0.43, Z + 0.01],
    [X, h - 0.45, Z + 0.01],
    [X + 0.15, h - 0.43, Z + 0.01],
    [X + 0.32, h - 0.38, Z + 0.01],
  ] as const;
  F.T(bow, (t) => 0.022 - 0.01 * Math.abs(t - 0.5), W, metal, 0, { tub: 8, rad: 5, lump: 0, sz: 0.6 });
  F.fine(() => {
    F.beam([X - 0.31, h - 0.38, Z + 0.01], [X, h - 0.2, Z + 0.02], 0.008, 0.008, W, F.C.white);
    F.beam([X + 0.31, h - 0.38, Z + 0.01], [X, h - 0.2, Z + 0.02], 0.008, 0.008, W, F.C.white);
    F.beam([X, h - 0.2, Z + 0.045], [X, h - 0.56, Z + 0.045], 0.014, 0.014, W, brass);
  });
}

function rifle(F: Prims, h: number, wood: Rgb, metal: Rgb, brass: Rgb): void {
  F.box(0.05, 0.34, 0.08, [X, h + 0.13, Z - 0.01], W, wood, [0.12, 0, 0]);
  F.box(0.045, 0.3, 0.06, [X, h - 0.12, Z], W, wood);
  const barrel = { tub: 2, rad: 6, lump: 0, cap0: false, cap1: false };
  F.T(
    [
      [X, h - 0.05, Z + 0.025],
      [X, h - 0.95, Z + 0.025],
    ],
    0.013,
    W,
    metal,
    0,
    barrel,
  );
  F.fine(() => {
    F.T(
      [
        [X, h + 0.02, Z + 0.07],
        [X, h - 0.26, Z + 0.07],
      ],
      0.017,
      W,
      F.C.dark,
      0,
      { tub: 2, rad: 6, lump: 0 },
    );
    F.box(0.02, 0.04, 0.03, [X, h - 0.02, Z + 0.05], W, brass);
    F.box(0.02, 0.05, 0.02, [X, h - 0.93, Z + 0.045], W, metal);
  });
}
