// Hero (守夜人) look: surface classes (aSkin) shared by the model and its material, and the palette.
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
