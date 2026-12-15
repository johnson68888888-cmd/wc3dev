// Shared surface classes (aSkin) for armoured crowd figures (盾卫) and legacy frost palette (wyrm glow).
import type { Rgb } from '@wc3dev/procgeo';

/** aSkin surface classes read by the hero material (hero-mat.ts). */
export const HSKIN = { cloth: 0, skin: 1, eye: 2, metal: 3, leather: 4, glow: 5 } as const;

/** Default glow palette (linear RGB) read by hero-mat.ts. */
export const HCOL = {
  ember: [1, 0.55, 0.18],
} as const satisfies Record<string, Rgb>;

/**
 * Frost knight (霜誓骑士) legacy palette (wyrm glow): gunmetal saronite plate, cold-silver trim, frost-wolf pelt,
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
