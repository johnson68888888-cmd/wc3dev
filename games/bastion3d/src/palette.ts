// Colour-vision palette in force: pure selectors over data/palette.ts and the pref (views read them every frame).
import { PALETTES, type PaletteDef, type PaletteKey } from './data/palette.ts';
import { PREFS } from './prefs.ts';

/** `gradeColour` grade of a set drop. */
export const SET_GRADE = 5;

/** The palette of a mode. */
export const paletteOf = (mode: PaletteKey): PaletteDef => PALETTES[mode];

/** The palette of the pref in force (changes without a reload when the pref does). */
export const pal = (): PaletteDef => PALETTES[PREFS.palette];

/** '#rrggbb' as [r, g, b] in 0..1 (shader uniforms, instance colours). */
export function hexRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Largest per-channel gap (0..255) between two '#rrggbb' colours. */
export function channelDistance(a: string, b: string): number {
  const x = hexRgb(a);
  const y = hexRgb(b);
  return Math.round(255 * Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2])));
}

/** Beam / gem colour of loot grade `q` (data/quality.ts index; SET_GRADE: a set drop): `fallback` (the grade's own
 *  beam colour) in the default mode, the palette's grade colour otherwise; white (0) always keeps `fallback`. */
export function gradeColour(
  mode: PaletteKey,
  q: number,
  fallback: readonly [number, number, number],
): readonly [number, number, number] {
  if (mode === 'off' || q < 1 || q > SET_GRADE) return fallback;
  const p = PALETTES[mode];
  return hexRgb([p.q1, p.q2, p.q3, p.q4, p.qSet][q - 1]);
}
