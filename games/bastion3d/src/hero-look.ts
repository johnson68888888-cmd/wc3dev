// Hero looks (守夜人, 铸铁守卫): surface classes (aSkin) shared by the model and its material, and the palette.
import type { KitLook } from '@wc3dev/figure';
import type { Rgb } from '@wc3dev/procgeo';

/** aSkin surface classes read by the hero material (hero-mat.ts). */
export const HSKIN = { cloth: 0, skin: 1, eye: 2, metal: 3, leather: 4, glow: 5 } as const;

/** Hero palette (linear RGB); the material adds wear, weave and sheen per class. */
export const HCOL = {
  cloak: [0.2, 0.026, 0.024],
  lining: [0.055, 0.045, 0.055],
  plate: [0.3, 0.305, 0.32],
  dark: [0.07, 0.075, 0.09],
  pants: [0.09, 0.08, 0.075],
  brass: [0.5, 0.34, 0.1],
  leather: [0.13, 0.075, 0.04],
  fur: [0.12, 0.09, 0.065],
  hair: [0.09, 0.06, 0.04],
  wood: [0.2, 0.11, 0.05],
  ember: [1, 0.55, 0.18],
} as const satisfies Record<string, Rgb>;

/** Iron guard (铸铁守卫) palette: blackened cast iron, bronze trim, a dark blue surcoat, ember-hot seams. */
export const GCOL = {
  iron: [0.11, 0.11, 0.12],
  ironHi: [0.2, 0.2, 0.215],
  bronze: [0.42, 0.25, 0.09],
  coat: [0.035, 0.05, 0.1],
  mail: [0.15, 0.15, 0.16],
  leather: [0.1, 0.06, 0.035],
  wood: [0.17, 0.1, 0.05],
} as const satisfies Record<string, Rgb>;

/** Blademaster (烈刃剑圣) palette: bronzed warrior skin, obsidian hakama, vermilion lacquer, honed steel & molten gold. */
export const BCOL = {
  skin: [0.42, 0.27, 0.17],
  hair: [0.03, 0.028, 0.034],
  cloth: [0.048, 0.045, 0.055],
  crimson: [0.46, 0.045, 0.032],
  crimsonDk: [0.24, 0.022, 0.02],
  lacquer: [0.085, 0.085, 0.1],
  steel: [0.5, 0.52, 0.56],
  spine: [0.16, 0.17, 0.2],
  gold: [0.64, 0.43, 0.11],
  bead: [0.28, 0.032, 0.024],
  flame: [1.0, 0.44, 0.09],
} as const satisfies Record<string, Rgb>;

/**
 * Frost knight (霜誓骑士) legacy palette (wyrm glow, hero rim): gunmetal saronite plate, cold-silver trim, frost-wolf pelt,
 * pale locks & cyan glow.
 */
export const LCOL = {
  plate: [0.078, 0.088, 0.11],
  dark: [0.018, 0.022, 0.03],
  silver: [0.5, 0.55, 0.62],
  steel: [0.38, 0.45, 0.54],
  cloak: [0.018, 0.024, 0.042],
  lining: [0.04, 0.1, 0.17],
  fur: [0.2, 0.22, 0.26],
  hair: [0.52, 0.56, 0.6],
  bone: [0.56, 0.54, 0.48],
  leather: [0.045, 0.04, 0.038],
  frost: [0.3, 0.92, 1.38],
} as const satisfies Record<string, Rgb>;

/** Allied Scourge Ghoul (食尸鬼) palette: grave-grey undead flesh, dark sinew, aged bone & cyan necromantic glow. */
export const GHCOL = {
  flesh: [0.145, 0.165, 0.14],
  dark: [0.045, 0.048, 0.045],
  sinew: [0.15, 0.055, 0.052],
  bone: [0.54, 0.51, 0.42],
  rags: [0.04, 0.045, 0.058],
  claw: [0.45, 0.44, 0.37],
  frost: [0.26, 0.92, 1.25],
} as const satisfies Record<string, Rgb>;

/**
 * Frost-oath knight (霜誓骑士) kit look: blue-grey steel, worn lighter edges, navy cloth, brown leather, bone, ice glow.
 */
export const KNIGHT_LOOK = {
  plate: [0.1, 0.13, 0.17],
  edge: [0.3, 0.36, 0.43],
  dark: [0.012, 0.015, 0.022],
  cloth: [0.016, 0.022, 0.045],
  leather: [0.075, 0.042, 0.024],
  bone: [0.5, 0.46, 0.38],
  horn: [0.3, 0.27, 0.22],
  glow: [0.3, 0.92, 1.38],
  ids: {
    metal: HSKIN.metal,
    cloth: HSKIN.cloth,
    leather: HSKIN.leather,
    bone: HSKIN.leather,
    glow: HSKIN.glow,
    eye: HSKIN.eye,
  },
} as const satisfies KitLook;
