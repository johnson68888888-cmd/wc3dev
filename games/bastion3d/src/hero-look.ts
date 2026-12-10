// Hero looks (守夜人, 铸铁守卫): surface classes (aSkin) shared by the model and its material, and the palette.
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

/** Lich King (巫妖王) palette: blackened saronite plate, tarnished frost-silver, indigo cape & Frostmourne cyan. */
export const LCOL = {
  plate: [0.1, 0.115, 0.145],
  dark: [0.032, 0.038, 0.052],
  silver: [0.36, 0.42, 0.5],
  steel: [0.5, 0.62, 0.76],
  cloak: [0.04, 0.06, 0.11],
  lining: [0.07, 0.14, 0.22],
  fur: [0.14, 0.16, 0.2],
  bone: [0.46, 0.5, 0.54],
  leather: [0.06, 0.065, 0.08],
  frost: [0.24, 0.85, 1.2],
} as const satisfies Record<string, Rgb>;

/** Allied Scourge Ghoul (食尸鬼) palette: pale frost-ash flesh, dark-ice bone spikes & luminous cyan necromantic eyes. */
export const GHCOL = {
  flesh: [0.22, 0.28, 0.34],
  dark: [0.07, 0.095, 0.13],
  bone: [0.44, 0.52, 0.58],
  rags: [0.05, 0.075, 0.115],
  claw: [0.32, 0.68, 0.88],
  frost: [0.22, 0.88, 1.18],
} as const satisfies Record<string, Rgb>;
